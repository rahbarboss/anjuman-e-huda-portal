import express from 'express';
import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import multer from 'multer';
// @ts-ignore
import convert from 'heic-convert';
import { createServer as createViteServer } from 'vite';
import { initialDatabase, defaultCoreCommitteeWing, defaultBanners } from './src/defaultData.ts';
import { AppDatabase } from './src/types.ts';

const app = express();
const PORT = 3000;

// Middleware for parsing JSON with generous payload limits
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure persistent data directory and file exist
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Read database
function readDb(): AppDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed: AppDatabase = JSON.parse(raw);
      let needsWrite = false;

      if (parsed.niicsInCharge === undefined) {
        parsed.niicsInCharge = initialDatabase.niicsInCharge || [];
        needsWrite = true;
      }

      if (parsed.wingPrograms === undefined) {
        parsed.wingPrograms = initialDatabase.wingPrograms || [];
        needsWrite = true;
      }

      if (parsed.coreCommitteePosters === undefined) {
        parsed.coreCommitteePosters = initialDatabase.coreCommitteePosters || [];
        needsWrite = true;
      }

      // Ensure Core Committee is present in wings list
      if (parsed.wings && !parsed.wings.some((w: any) => w.id === 'core-committee')) {
        parsed.wings.unshift(defaultCoreCommitteeWing);
        needsWrite = true;
      }

      // Purge any legacy dummy wings (specifically dummy wing-iic or mock wings with Unsplash photos)
      if (parsed.wings && Array.isArray(parsed.wings)) {
        const initialCount = parsed.wings.length;
        parsed.wings = parsed.wings.filter(
          (w: any) =>
            w.id !== 'wing-iic' &&
            !(w.name && w.name.includes('Islamic Information Centre')) &&
            !(w.id?.startsWith('wing-') && w.id !== 'core-committee' && !w.id.startsWith('wing_'))
        );
        if (parsed.wings.length !== initialCount) {
          needsWrite = true;
        }
      }

      // Ensure banners array exists
      if (parsed.banners === undefined) {
        parsed.banners = defaultBanners || [];
        needsWrite = true;
      }
      if (parsed.socialLinks === undefined) {
        parsed.socialLinks = initialDatabase.socialLinks || [];
        needsWrite = true;
      }

      if (needsWrite) {
        writeDb(parsed);
      }
      return parsed;
    }
  } catch (err) {
    console.error('Error reading db.json, falling back to initial data:', err);
  }
  // Initialize with initialDatabase
  writeDb(initialDatabase);
  return initialDatabase;
}

// Write database atomically
function writeDb(data: AppDatabase): void {
  try {
    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('Failed to write db.json:', err);
  }
}

// Initialize db file on startup
readDb();

// Auto-convert and serve HEIC files as JPEG on the fly if requested
app.get('/uploads/:filename', async (req, res, next) => {
  const filename = req.params.filename;
  const filePath = path.join(UPLOAD_DIR, filename);

  if (filename.toLowerCase().endsWith('.heic') || filename.toLowerCase().endsWith('.heif')) {
    const jpgFilename = filename.replace(/\.(heic|heif)$/i, '.jpg');
    const jpgPath = path.join(UPLOAD_DIR, jpgFilename);

    if (fs.existsSync(jpgPath)) {
      res.setHeader('Content-Type', 'image/jpeg');
      return res.sendFile(jpgPath);
    }

    if (fs.existsSync(filePath)) {
      try {
        const inputBuffer = fs.readFileSync(filePath);
        const outputBuffer = await convert({ buffer: inputBuffer, format: 'JPEG', quality: 0.95 });
        fs.writeFileSync(jpgPath, outputBuffer);
        res.setHeader('Content-Type', 'image/jpeg');
        return res.sendFile(jpgPath);
      } catch (err) {
        console.error('HEIC conversion error on GET:', err);
      }
    }
  }
  next();
});

// Serve uploads statically
app.use('/uploads', express.static(UPLOAD_DIR));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${cleanName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB limit
});

// ======================== API ROUTES ========================

// 1. Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ANJUMAN-E-HUDA Backend', timestamp: new Date().toISOString() });
});

// 1b. Public runtime configuration (URL and public anon key only; never expose private/service_role keys)
app.get('/api/public-config', (_req, res) => {
  const rawUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const rawKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  const supabaseUrl = rawUrl && !rawUrl.includes('your-project-id') ? rawUrl : '';
  const supabaseAnonKey = rawKey && !rawKey.includes('your-anon-key') ? rawKey : '';
  res.setHeader('Cache-Control', 'no-store');
  res.json({ supabaseUrl, supabaseAnonKey });
});

// 2. Secret Admin Authentication
// Required credentials -> Username: anjuman, Password: anjuman2026
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (username === 'anjuman' && password === 'anjuman2026') {
    const token = `huda_auth_${Buffer.from(`anjuman:${Date.now()}`).toString('base64')}`;
    return res.json({
      success: true,
      message: 'Authentication successful. Welcome to ANJUMAN-E-HUDA Central Admin Panel.',
      token,
      user: {
        username: 'anjuman',
        role: 'Central Union Administrator',
        permissions: ['ALL_ACCESS'],
      },
    });
  }
  return res.status(401).json({
    success: false,
    message: 'Invalid credentials. Access restricted to authorized ANJUMAN-E-HUDA executives.',
  });
});

// 3. Media Management: Drag & Drop upload (with automatic HEIC -> JPEG conversion)
app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file was uploaded.' });
  }

  let finalFilename = req.file.filename;
  let finalMime = req.file.mimetype;
  let finalSize = req.file.size;

  // Convert HEIC/HEIF to JPEG automatically
  if (
    req.file.originalname.toLowerCase().endsWith('.heic') ||
    req.file.originalname.toLowerCase().endsWith('.heif') ||
    req.file.mimetype.includes('heic') ||
    req.file.mimetype.includes('heif')
  ) {
    try {
      const inputBuffer = fs.readFileSync(req.file.path);
      const outputBuffer = await convert({
        buffer: inputBuffer,
        format: 'JPEG',
        quality: 0.95,
      });
      const jpgFilename = req.file.filename.replace(/\.(heic|heif)$/i, '.jpg');
      const jpgPath = path.join(UPLOAD_DIR, jpgFilename);
      fs.writeFileSync(jpgPath, outputBuffer);
      finalFilename = jpgFilename;
      finalMime = 'image/jpeg';
      finalSize = outputBuffer.length;
    } catch (err) {
      console.warn('Server-side HEIC conversion error:', err);
    }
  }

  const publicUrl = `/uploads/${finalFilename}`;
  return res.json({
    success: true,
    url: publicUrl,
    filename: finalFilename,
    originalName: req.file.originalname,
    size: finalSize,
    mimetype: finalMime,
  });
});

// 4. Get all Content
app.get('/api/content', (_req, res) => {
  const data = readDb();
  res.setHeader('Cache-Control', 'no-store');
  res.json(data);
});

// 5. Update complete database
app.post('/api/content', (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== 'object') {
    return res.status(400).json({ success: false, message: 'Invalid content payload' });
  }
  const current = readDb();
  const merged = { ...current, ...incoming };
  writeDb(merged);
  res.json({ success: true, data: merged });
});

app.put('/api/content', (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== 'object') {
    return res.status(400).json({ success: false, message: 'Invalid content payload' });
  }
  const current = readDb();
  const merged = { ...current, ...incoming };
  writeDb(merged);
  res.json({ success: true, data: merged });
});

// 6. Section updates
app.put('/api/homepage', (req, res) => {
  const db = readDb();
  db.homepage = { ...db.homepage, ...req.body };
  writeDb(db);
  res.json({ success: true, data: db.homepage });
});

app.put('/api/achievements', (req, res) => {
  const db = readDb();
  db.achievements = { ...db.achievements, ...req.body };
  writeDb(db);
  res.json({ success: true, data: db.achievements });
});

app.get('/api/telemetry', (_req, res) => {
  const db = readDb();
  res.json({ success: true, data: db.telemetry });
});

app.put('/api/telemetry', (req, res) => {
  const db = readDb();
  db.telemetry = { ...db.telemetry, ...req.body };
  writeDb(db);
  res.json({ success: true, data: db.telemetry });
});

// Leaders CRUD
app.post('/api/leaders', (req, res) => {
  const db = readDb();
  const newLeader = {
    id: `ldr-${Date.now()}`,
    ...req.body,
  };
  db.leaders.unshift(newLeader);
  writeDb(db);
  res.json({ success: true, item: newLeader, leaders: db.leaders });
});

app.put('/api/leaders/:id', (req, res) => {
  const db = readDb();
  const index = db.leaders.findIndex((l) => l.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Leader not found' });
  }
  db.leaders[index] = { ...db.leaders[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.leaders[index], leaders: db.leaders });
});

app.delete('/api/leaders/:id', (req, res) => {
  const db = readDb();
  db.leaders = db.leaders.filter((l) => l.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, leaders: db.leaders });
});

// Pillars CRUD
app.get('/api/pillars', (_req, res) => {
  const db = readDb();
  res.json({ success: true, pillars: db.pillars || [] });
});

app.post('/api/pillars', (req, res) => {
  const db = readDb();
  if (!db.pillars) db.pillars = [];
  const newItem = {
    id: `pillar-${Date.now()}`,
    ...req.body,
  };
  db.pillars.push(newItem);
  writeDb(db);
  res.json({ success: true, item: newItem, pillars: db.pillars });
});

app.put('/api/pillars/:id', (req, res) => {
  const db = readDb();
  if (!db.pillars) db.pillars = [];
  const index = db.pillars.findIndex((p: any) => p.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Pillar not found' });
  }
  db.pillars[index] = { ...db.pillars[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.pillars[index], pillars: db.pillars });
});

app.delete('/api/pillars/:id', (req, res) => {
  const db = readDb();
  if (!db.pillars) db.pillars = [];
  db.pillars = db.pillars.filter((p: any) => p.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, pillars: db.pillars });
});

// NIICS In-Charge CRUD
app.get('/api/niics-incharge', (_req, res) => {
  const db = readDb();
  res.json({ success: true, niicsInCharge: db.niicsInCharge || [] });
});

app.post('/api/niics-incharge', (req, res) => {
  const db = readDb();
  if (!db.niicsInCharge) db.niicsInCharge = [];
  const newItem = {
    id: `niics-${Date.now()}`,
    ...req.body,
  };
  db.niicsInCharge.unshift(newItem);
  writeDb(db);
  res.json({ success: true, item: newItem, niicsInCharge: db.niicsInCharge });
});

app.put('/api/niics-incharge/:id', (req, res) => {
  const db = readDb();
  if (!db.niicsInCharge) db.niicsInCharge = [];
  const index = db.niicsInCharge.findIndex((n) => n.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'NIICS In-Charge not found' });
  }
  db.niicsInCharge[index] = { ...db.niicsInCharge[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.niicsInCharge[index], niicsInCharge: db.niicsInCharge });
});

app.delete('/api/niics-incharge/:id', (req, res) => {
  const db = readDb();
  if (!db.niicsInCharge) db.niicsInCharge = [];
  db.niicsInCharge = db.niicsInCharge.filter((n) => n.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, niicsInCharge: db.niicsInCharge });
});

// Programs CRUD
app.post('/api/programs', (req, res) => {
  const db = readDb();
  const newProg = {
    id: `prog-${Date.now()}`,
    ...req.body,
  };
  db.programs.unshift(newProg);
  writeDb(db);
  res.json({ success: true, item: newProg, programs: db.programs });
});

app.put('/api/programs/:id', (req, res) => {
  const db = readDb();
  const index = db.programs.findIndex((p) => p.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Program not found' });
  }
  db.programs[index] = { ...db.programs[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.programs[index], programs: db.programs });
});

app.delete('/api/programs/:id', (req, res) => {
  const db = readDb();
  db.programs = db.programs.filter((p) => p.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, programs: db.programs });
});

// Highlights CRUD
app.post('/api/highlights', (req, res) => {
  const db = readDb();
  const newHl = {
    id: `hl-${Date.now()}`,
    ...req.body,
  };
  db.highlights.unshift(newHl);
  writeDb(db);
  res.json({ success: true, item: newHl, highlights: db.highlights });
});

app.put('/api/highlights/:id', (req, res) => {
  const db = readDb();
  const index = db.highlights.findIndex((h) => h.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Highlight not found' });
  }
  db.highlights[index] = { ...db.highlights[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.highlights[index], highlights: db.highlights });
});

app.delete('/api/highlights/:id', (req, res) => {
  const db = readDb();
  db.highlights = db.highlights.filter((h) => h.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, highlights: db.highlights });
});

// Wings CRUD
app.post('/api/wings', (req, res) => {
  const db = readDb();
  const newWing = {
    id: `wing-${Date.now()}`,
    ...req.body,
  };
  db.wings.push(newWing);
  writeDb(db);
  res.json({ success: true, item: newWing, wings: db.wings });
});

app.put('/api/wings/:id', (req, res) => {
  const db = readDb();
  const index = db.wings.findIndex((w) => w.id === req.params.id);
  if (index === -1) {
    const newWing = { id: req.params.id, ...req.body };
    db.wings.push(newWing);
    writeDb(db);
    return res.json({ success: true, item: newWing, wings: db.wings });
  }
  db.wings[index] = { ...db.wings[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.wings[index], wings: db.wings });
});

app.delete('/api/wings/:id', (req, res) => {
  const db = readDb();
  db.wings = db.wings.filter((w) => w.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, wings: db.wings });
});

// Wing Programs CRUD
app.get('/api/wing-programs', (_req, res) => {
  const db = readDb();
  res.json({ success: true, wingPrograms: db.wingPrograms || [] });
});

app.post('/api/wing-programs', (req, res) => {
  const db = readDb();
  if (!db.wingPrograms) db.wingPrograms = [];
  const newWP = {
    id: req.body?.id || `wprog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...req.body,
  };
  db.wingPrograms.unshift(newWP);
  writeDb(db);
  res.json({ success: true, item: newWP, wingPrograms: db.wingPrograms });
});

app.post('/api/wing-programs/bulk', (req, res) => {
  const incoming = req.body?.programs;
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return res.status(400).json({ success: false, message: 'No programs array provided.' });
  }
  const db = readDb();
  if (!db.wingPrograms) db.wingPrograms = [];
  const baseTs = Date.now();
  const created = incoming.map((p: any, idx: number) => ({
    ...p,
    id: p?.id || `wprog_${baseTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
  }));
  const filteredExisting = db.wingPrograms.filter(
    (wp) => !created.some((c: any) => c.id === wp.id)
  );
  db.wingPrograms = [...created, ...filteredExisting];
  writeDb(db);
  res.json({ success: true, items: created, savedCount: created.length, wingPrograms: db.wingPrograms });
});

app.put('/api/wing-programs/:id', (req, res) => {
  const db = readDb();
  if (!db.wingPrograms) db.wingPrograms = [];
  const index = db.wingPrograms.findIndex((wp) => wp.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Wing program not found' });
  }
  db.wingPrograms[index] = { ...db.wingPrograms[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.wingPrograms[index], wingPrograms: db.wingPrograms });
});

app.delete('/api/wing-programs/:id', (req, res) => {
  const db = readDb();
  if (!db.wingPrograms) db.wingPrograms = [];
  db.wingPrograms = db.wingPrograms.filter((wp) => wp.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, wingPrograms: db.wingPrograms });
});

// Core Committee Posters CRUD
app.get('/api/core-committee-posters', (_req, res) => {
  const db = readDb();
  res.json({ success: true, posters: db.coreCommitteePosters || [] });
});

app.post('/api/core-committee-posters', (req, res) => {
  const db = readDb();
  if (!db.coreCommitteePosters) db.coreCommitteePosters = [];
  const posterId = req.body.id || `ccp-${Date.now()}`;
  const newPoster = {
    ...req.body,
    id: posterId,
    uploadedAt: req.body.uploadedAt || new Date().toISOString(),
  };
  const existsIdx = db.coreCommitteePosters.findIndex(
    (p: any) => p.id === posterId || (newPoster.tenure && p.tenure === newPoster.tenure)
  );
  if (existsIdx !== -1) {
    db.coreCommitteePosters[existsIdx] = newPoster;
  } else {
    db.coreCommitteePosters.unshift(newPoster);
  }
  writeDb(db);
  res.json({ success: true, item: newPoster, posters: db.coreCommitteePosters });
});

app.put('/api/core-committee-posters/:id', (req, res) => {
  const db = readDb();
  if (!db.coreCommitteePosters) db.coreCommitteePosters = [];
  const index = db.coreCommitteePosters.findIndex((p: any) => p.id === req.params.id);
  if (index === -1) {
    const newPoster = { id: req.params.id, ...req.body };
    db.coreCommitteePosters.unshift(newPoster);
    writeDb(db);
    return res.json({ success: true, item: newPoster, posters: db.coreCommitteePosters });
  }
  db.coreCommitteePosters[index] = { ...db.coreCommitteePosters[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.coreCommitteePosters[index], posters: db.coreCommitteePosters });
});

app.delete('/api/core-committee-posters/:id', (req, res) => {
  const db = readDb();
  if (!db.coreCommitteePosters) db.coreCommitteePosters = [];
  db.coreCommitteePosters = db.coreCommitteePosters.filter((p: any) => p.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, posters: db.coreCommitteePosters });
});

// Banners (Hero Rotating Posters) CRUD
app.get('/api/banners', (_req, res) => {
  const db = readDb();
  res.json({ success: true, banners: db.banners || [] });
});

app.post('/api/banners', (req, res) => {
  const db = readDb();
  if (!db.banners) db.banners = [];
  const newBanner = {
    ...req.body,
    id: req.body.id || `bnr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    createdAt: new Date().toISOString(),
    displayOrder: req.body.displayOrder ?? (db.banners.length + 1),
    isActive: req.body.isActive !== false,
  };
  db.banners.push(newBanner);
  writeDb(db);
  res.json({ success: true, item: newBanner, banners: db.banners });
});

app.put('/api/banners/:id', (req, res) => {
  const db = readDb();
  if (!db.banners) db.banners = [];
  const index = db.banners.findIndex((b: any) => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Banner not found' });
  }
  db.banners[index] = { ...db.banners[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.banners[index], banners: db.banners });
});

app.delete('/api/banners/:id', (req, res) => {
  const db = readDb();
  if (!db.banners) db.banners = [];
  db.banners = db.banners.filter((b: any) => b.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, banners: db.banners });
});

app.patch('/api/banners/:id/toggle', (req, res) => {
  const db = readDb();
  if (!db.banners) db.banners = [];
  const index = db.banners.findIndex((b: any) => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Banner not found' });
  }
  db.banners[index].isActive = !db.banners[index].isActive;
  writeDb(db);
  res.json({ success: true, item: db.banners[index], banners: db.banners });
});

// Social Media Links CRUD
app.get('/api/social-links', (_req, res) => {
  const db = readDb();
  res.json({ success: true, socialLinks: db.socialLinks || [] });
});

app.post('/api/social-links', (req, res) => {
  const db = readDb();
  if (!db.socialLinks) db.socialLinks = [];
  const newLink = {
    id: req.body.id || `soc-${Date.now()}`,
    ...req.body,
  };
  db.socialLinks.push(newLink);
  writeDb(db);
  res.json({ success: true, item: newLink, socialLinks: db.socialLinks });
});

app.put('/api/social-links/:id', (req, res) => {
  const db = readDb();
  if (!db.socialLinks) db.socialLinks = [];
  const index = db.socialLinks.findIndex((s: any) => s.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Social link not found' });
  }
  db.socialLinks[index] = { ...db.socialLinks[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.socialLinks[index], socialLinks: db.socialLinks });
});

app.delete('/api/social-links/:id', (req, res) => {
  const db = readDb();
  if (!db.socialLinks) db.socialLinks = [];
  db.socialLinks = db.socialLinks.filter((s: any) => s.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, socialLinks: db.socialLinks });
});

// Announcements CRUD
app.post('/api/announcements', (req, res) => {
  const db = readDb();
  const newAnn = {
    id: `ann-${Date.now()}`,
    ...req.body,
  };
  db.announcements.unshift(newAnn);
  writeDb(db);
  res.json({ success: true, item: newAnn, announcements: db.announcements });
});

app.put('/api/announcements/:id', (req, res) => {
  const db = readDb();
  const index = db.announcements.findIndex((a) => a.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Announcement not found' });
  }
  db.announcements[index] = { ...db.announcements[index], ...req.body };
  writeDb(db);
  res.json({ success: true, item: db.announcements[index], announcements: db.announcements });
});

app.delete('/api/announcements/:id', (req, res) => {
  const db = readDb();
  db.announcements = db.announcements.filter((a) => a.id !== req.params.id);
  writeDb(db);
  res.json({ success: true, announcements: db.announcements });
});

// CAU Operations
app.put('/api/cau', (req, res) => {
  const db = readDb();
  db.cau = { ...db.cau, ...req.body };
  writeDb(db);
  res.json({ success: true, data: db.cau });
});

app.delete('/api/cau/resolutions/:id', (req, res) => {
  const db = readDb();
  if (db.cau && db.cau.latestResolutions) {
    db.cau.latestResolutions = db.cau.latestResolutions.filter((r) => r.id !== req.params.id);
    writeDb(db);
  }
  res.json({ success: true, cau: db.cau });
});

// Rankings Operations
app.put('/api/rankings', (req, res) => {
  const db = readDb();
  db.rankings = { ...db.rankings, ...req.body };
  writeDb(db);
  res.json({ success: true, data: db.rankings });
});

app.delete('/api/rankings/wings/:name', (req, res) => {
  const db = readDb();
  if (db.rankings && db.rankings.topWings) {
    db.rankings.topWings = db.rankings.topWings.filter((w) => w.wingName !== decodeURIComponent(req.params.name));
    writeDb(db);
  }
  res.json({ success: true, rankings: db.rankings });
});

app.delete('/api/rankings/participants/:name', (req, res) => {
  const db = readDb();
  if (db.rankings && db.rankings.topParticipants) {
    db.rankings.topParticipants = db.rankings.topParticipants.filter((p) => p.name !== decodeURIComponent(req.params.name));
    writeDb(db);
  }
  res.json({ success: true, rankings: db.rankings });
});

// Contact & Inquiries Operations
app.put('/api/contact-settings', (req, res) => {
  const db = readDb();
  db.contactSettings = { ...db.contactSettings, ...req.body };
  writeDb(db);
  res.json({ success: true, data: db.contactSettings });
});

app.delete('/api/inquiries/:id', (req, res) => {
  const db = readDb();
  if (db.inquiries) {
    db.inquiries = db.inquiries.filter((inq) => inq.id !== req.params.id);
    writeDb(db);
  }
  res.json({ success: true, inquiries: db.inquiries });
});

// Reset to seed data
app.post('/api/reset-seed', (_req, res) => {
  writeDb(initialDatabase);
  res.json({ success: true, data: initialDatabase });
});

// Routine to keep local db.json 100% synchronized with Supabase cloud database
function triggerSupabaseSync() {
  try {
    const scriptPath = path.join(process.cwd(), 'scripts', 'syncSupabase.cjs');
    if (fs.existsSync(scriptPath)) {
      execFile('node', [scriptPath], { env: process.env, timeout: 25000 }, (err: any, stdout: string, stderr: string) => {
        if (err) console.warn('[Supabase Auto-Sync] Warning:', err.message);
        else if (stdout) console.log(stdout.trim());
        if (stderr) console.warn('[Supabase Auto-Sync] Notice:', stderr.trim());
      });
    }
  } catch (e) {
    console.warn('[Supabase Auto-Sync] Error triggering sync:', e);
  }
}

// ======================== SERVER & VITE ========================
async function startServer() {
  // Sync immediately on server startup so the very first request receives fresh admin data
  triggerSupabaseSync();
  // Keep syncing in background every 3 minutes
  setInterval(triggerSupabaseSync, 180000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ANJUMAN-E-HUDA server is active on http://0.0.0.0:${PORT}`);
  });
}

startServer();
