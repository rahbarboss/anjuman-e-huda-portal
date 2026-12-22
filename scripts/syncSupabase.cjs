const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

function isValidHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('your-project-id')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const rawUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
const rawKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

if (!isValidHttpUrl(rawUrl) || !rawKey || rawKey.includes('your-anon-key')) {
  console.warn('[Supabase Sync] Missing or placeholder Supabase env vars; skipping sync.');
  process.exit(0);
}

const supabase = createClient(rawUrl, rawKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function safeParseJson(value, fallback) {
  if (typeof value !== 'string') return value || fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function fullSync() {
  console.log('[Supabase Sync] Starting full sync...');
  const t0 = Date.now();

  try {
    const [
      settingsRes,
      eventsRes,
      noticesRes,
      activitiesRes,
      membersRes,
      niicsRes,
      wingsRes,
      docsRes,
      inquiriesRes,
      socialRes,
      postersRes,
      wpRes,
      bannersRes,
    ] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 'central').maybeSingle(),
      supabase.from('events').select('*').order('date', { ascending: false }),
      supabase.from('notices').select('*').order('is_pinned', { ascending: false }),
      supabase.from('activities').select('*').order('date', { ascending: false }),
      supabase.from('members').select('*').order('created_at', { ascending: true }),
      supabase.from('niics_directors').select('*').order('created_at', { ascending: true }),
      supabase.from('wings').select('*').order('name', { ascending: true }),
      supabase.from('documents').select('*').order('created_at', { ascending: false }),
      supabase.from('student_inquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('socialmedia').select('*').order('display_order', { ascending: true }),
      supabase.from('core_committee_posters').select('*').order('tenure', { ascending: false }),
      supabase.from('wing_programs').select('*').order('date', { ascending: false }),
      supabase.from('banners').select('*').order('display_order', { ascending: true }),
    ]);

    const dbPath = path.join(process.cwd(), 'data', 'db.json');
    let currentDb = {};
    if (fs.existsSync(dbPath)) {
      try {
        currentDb = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
      } catch {
        currentDb = {};
      }
    }

    let updatedSections = 0;

    // 0. Site Settings (homepage & contactSettings)
    if (!settingsRes.error && settingsRes.data) {
      const s = settingsRes.data;
      currentDb.homepage = {
        ...(currentDb.homepage || {}),
        heroTitle: s.hero_title || currentDb.homepage?.heroTitle || 'ANJUMAN-E-HUDA',
        heroSubtitle: s.hero_subtitle || currentDb.homepage?.heroSubtitle || '',
        heroBadge: s.hero_badge || currentDb.homepage?.heroBadge || 'OFFICIAL APEX STUDENT BODY',
        heroBgUrl: s.hero_bg_url || currentDb.homepage?.heroBgUrl || '',
        aboutText: s.about_text || currentDb.homepage?.aboutText || '',
        vision: s.vision || currentDb.homepage?.vision || '',
        mission: s.mission || currentDb.homepage?.mission || '',
      };
      currentDb.contactSettings = {
        ...(currentDb.contactSettings || {}),
        campusAddress:
          s.campus_address &&
          s.campus_address !== 'Central Secretariat Quadrangle, Gate 4, Main Campus, Chemmad, Kerala 676306' &&
          !s.campus_address.includes('Gate 4')
            ? s.campus_address
            : (currentDb.contactSettings?.campusAddress || 'Darul Huda Islamic University'),
        officialEmail:
          s.official_email &&
          s.official_email !== 'central.union@anjumanehuda.org' &&
          s.official_email !== 'secretariat@anjumanehuda.org'
            ? s.official_email
            : (currentDb.contactSettings?.officialEmail || 'anjumanehuda@dhiu.in'),
        helplinePhone: s.helpline_phone || currentDb.contactSettings?.helplinePhone || '+91 98765 43210',
        secondaryPhone: s.secondary_phone || currentDb.contactSettings?.secondaryPhone || '+91 98765 43211',
        officeHours: s.office_hours || currentDb.contactSettings?.officeHours || 'Mon - Sat: 08:30 AM - 05:30 PM (IST)',
        emergencyDesk: s.emergency_desk || currentDb.contactSettings?.emergencyDesk || 'Student Affairs Room 102 (24/7 Helpline available)',
      };
      updatedSections++;
    } else if (settingsRes.error) {
      console.warn('[Supabase Sync] site_settings warning:', settingsRes.error.message);
    }

    // 1. Banners (always replace when query succeeds so deletions propagate)
    if (!bannersRes.error && Array.isArray(bannersRes.data)) {
      currentDb.banners = bannersRes.data.map((b) => ({
        id: b.id,
        title: b.title || '',
        imageUrl: b.image_url || b.imageUrl || '',
        imageUrl2: b.image_url_2 || b.image_url2 || b.imageUrl2 || undefined,
        title2: b.title_2 || b.title2 || undefined,
        linkUrl: b.link_url || b.linkUrl || '',
        linkUrl2: b.link_url_2 || b.link_url2 || b.linkUrl2 || undefined,
        orientation: b.orientation === 'portrait' ? 'portrait' : 'landscape',
        displayOrder: typeof b.display_order === 'number' ? b.display_order : 1,
        isActive: b.is_active !== undefined ? b.is_active : true,
        createdAt: b.created_at || b.createdAt || new Date().toISOString(),
        fileSizeKb: b.file_size_kb,
        fileSizeKb2: b.file_size_kb_2 || b.file_size_kb2 || undefined,
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.banners.length} banners`);
    } else if (bannersRes.error) {
      console.warn('[Supabase Sync] banners warning:', bannersRes.error.message);
    }

    // 2. Programs (from Supabase 'events')
    if (!eventsRes.error && Array.isArray(eventsRes.data)) {
      currentDb.programs = eventsRes.data.map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        banner: e.banner || '',
        date: e.date,
        time: e.time || '',
        venue: e.venue || '',
        description: e.description || '',
        tags: e.tags || [],
        status: e.status || 'Completed',
        registrationLink: e.registration_link || '',
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.programs.length} programs`);
    } else if (eventsRes.error) {
      console.warn('[Supabase Sync] events warning:', eventsRes.error.message);
    }

    // 3. Leaders (from Supabase 'members')
    if (!membersRes.error && Array.isArray(membersRes.data)) {
      currentDb.leaders = membersRes.data
        .map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role,
          tenure: m.tenure || '2026-27',
          photo: m.photo || '',
          department: m.department || '',
          quote: m.quote || '',
          email: m.email || '',
          phone: m.phone || '',
          order: typeof m.order_index === 'number' ? m.order_index : (typeof m.order === 'number' ? m.order : undefined),
        }))
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.leaders.length} leaders`);
    } else if (membersRes.error) {
      console.warn('[Supabase Sync] members warning:', membersRes.error.message);
    }

    // 4. Core Committee Posters
    if (!postersRes.error && Array.isArray(postersRes.data)) {
      currentDb.coreCommitteePosters = postersRes.data.map((p) => ({
        id: p.id,
        tenure: p.tenure,
        posterUrl: p.poster_url || p.posterUrl,
        title: p.title || `Core Committee ${p.tenure}`,
        description: p.description || '',
        uploadedAt: p.created_at || '',
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.coreCommitteePosters.length} core committee posters`);
    } else if (postersRes.error) {
      console.warn('[Supabase Sync] core_committee_posters warning:', postersRes.error.message);
    }

    // 5. NIICS In-Charge
    if (!niicsRes.error && Array.isArray(niicsRes.data)) {
      currentDb.niicsInCharge = niicsRes.data.map((n) => ({
        id: n.id,
        name: n.name,
        designation: n.designation || 'Central NIICS In-Charge',
        tenure: n.tenure || '2026-27',
        photo: n.photo || '',
        department: n.department || '',
        jurisdiction: n.jurisdiction || '',
        campuses: Array.isArray(n.campuses) ? n.campuses : [],
        quote: n.quote || '',
        email: n.email || '',
        phone: n.phone || '',
        officeLocation: n.office_location || '',
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.niicsInCharge.length} NIICS In-Charge`);
    } else if (niicsRes.error) {
      console.warn('[Supabase Sync] niics_directors warning:', niicsRes.error.message);
    }

    // 6. Wing Programs
    if (!wpRes.error && Array.isArray(wpRes.data)) {
      currentDb.wingPrograms = wpRes.data.map((wp) => ({
        id: wp.id,
        wingId: wp.wing_id || wp.wingId,
        wingName: wp.wing_name || wp.wingName || '',
        title: wp.title || wp.program_name || '',
        targetClass: wp.target_class || wp.targetClass || wp.category || '',
        date: wp.date || '',
        academicYear: wp.academic_year || wp.academicYear || wp.year || '2026-27',
        month: wp.month || '',
        description: wp.description || '',
        venue: wp.venue || '',
        status: wp.status || 'Completed',
        createdAt: wp.created_at || '',
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.wingPrograms.length} wing programs`);
    } else if (wpRes.error) {
      console.warn('[Supabase Sync] wing_programs warning:', wpRes.error.message);
    }

    // 7. Notices (Announcements)
    if (!noticesRes.error && Array.isArray(noticesRes.data)) {
      currentDb.announcements = noticesRes.data.map((n) => ({
        id: n.id,
        title: n.title,
        category: n.category || 'Notice',
        date: n.date,
        summary: n.summary || '',
        imageUrl: n.image_url || n.file_url || '',
        fileUrl: n.file_url || n.image_url || '',
        isPinned: Boolean(n.is_pinned),
        urgency: n.urgency || 'normal',
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.announcements.length} announcements`);
    } else if (noticesRes.error) {
      console.warn('[Supabase Sync] notices warning:', noticesRes.error.message);
    }

    // 8. Highlights
    if (!activitiesRes.error && Array.isArray(activitiesRes.data)) {
      currentDb.highlights = activitiesRes.data.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category || 'Event',
        imageUrl: a.image_url || '',
        date: a.date,
        description: a.description || '',
        tags: a.tags || [],
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.highlights.length} highlights`);
    } else if (activitiesRes.error) {
      console.warn('[Supabase Sync] activities warning:', activitiesRes.error.message);
    }

    // 9. Wings (extract inline base64 photos to uploads/ to keep payload lightweight)
    if (!wingsRes.error && Array.isArray(wingsRes.data)) {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      currentDb.wings = wingsRes.data.map((w) => {
        const ch = safeParseJson(w.chairman, {});
        const co = safeParseJson(w.convener, {});
        let chPhoto = w.chairman_photo || ch.photo || '';
        let coPhoto = w.convener_photo || co.photo || '';

        if (chPhoto && chPhoto.startsWith('data:image')) {
          const match = chPhoto.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
          if (match) {
            const fn = `wing_${w.id}_chairman.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
            const target = path.join(uploadsDir, fn);
            if (!fs.existsSync(target)) {
              fs.writeFileSync(target, Buffer.from(match[2], 'base64'));
            }
            chPhoto = `/uploads/${fn}`;
          }
        }
        if (coPhoto && coPhoto.startsWith('data:image')) {
          const match = coPhoto.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
          if (match) {
            const fn = `wing_${w.id}_convener.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
            const target = path.join(uploadsDir, fn);
            if (!fs.existsSync(target)) {
              fs.writeFileSync(target, Buffer.from(match[2], 'base64'));
            }
            coPhoto = `/uploads/${fn}`;
          }
        }

        return {
          id: w.id,
          name: w.name,
          shortName: w.short_name || w.name,
          description: w.description || '',
          iconName: w.icon_name || 'BookOpen',
          status: w.status || 'Active',
          currentTenure: w.current_tenure || '2026-27',
          chairman: {
            name: ch.name || '',
            contact: ch.contact || '',
            photo: chPhoto,
          },
          chairmanPhoto: chPhoto,
          convener: {
            name: co.name || '',
            contact: co.contact || '',
            photo: coPhoto,
          },
          convenerPhoto: coPhoto,
          history: Array.isArray(w.history) ? w.history : [],
        };
      });
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.wings.length} wings`);
    } else if (wingsRes.error) {
      console.warn('[Supabase Sync] wings warning:', wingsRes.error.message);
    }

    // 10. Social Media Links (try legacy 'social_media' alias if 'socialmedia' fails)
    let finalSocialData = socialRes.data;
    let finalSocialError = socialRes.error;
    if (finalSocialError) {
      const socialFallback = await supabase
        .from('social_media')
        .select('*')
        .order('display_order', { ascending: true });
      finalSocialData = socialFallback.data;
      finalSocialError = socialFallback.error;
    }
    if (!finalSocialError && Array.isArray(finalSocialData)) {
      currentDb.socialLinks = finalSocialData.map((item) => ({
        id: item.id,
        platform: item.platform,
        url: item.url,
        icon: (item.icon || 'globe').toLowerCase(),
        isActive: item.is_active !== false,
        displayOrder: item.display_order ?? 0,
      }));
      updatedSections++;
      console.log(`[Supabase Sync] Synced ${currentDb.socialLinks.length} social links`);
    } else if (finalSocialError) {
      console.warn('[Supabase Sync] socialmedia warning:', finalSocialError.message);
    }

    // 11. Documents (CAU Resolutions, Pillars, Telemetry)
    if (!docsRes.error && Array.isArray(docsRes.data)) {
      const allDocs = docsRes.data;
      const latestResolutions = allDocs
        .filter((d) => d.category === 'CAU Resolution' || d.category === 'Resolution')
        .map((d) => ({
          id: d.id,
          title: d.title,
          date: d.date || '',
          fileNumber: d.file_number || '',
          status: d.status || 'Adopted',
        }));

      currentDb.cau = {
        ...(currentDb.cau || {
          constitutionSummary:
            'The Central Advisory Union charter balances collegiate representation with democratic governance.',
          councilMembersCount: 24,
          sessionTerm: '2026-27',
        }),
        latestResolutions,
      };

      currentDb.pillars = allDocs
        .filter((d) => d.category === 'Pillar')
        .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')))
        .map((d) => {
          const parsed = safeParseJson(d.file_url, null);
          if (parsed && typeof parsed === 'object') {
            return {
              ...parsed,
              id: parsed.id || String(d.id).replace(/^pillar_/, ''),
              name: parsed.name || d.title,
              englishTitle: parsed.englishTitle || d.file_number || '',
              desc: parsed.desc || d.date || '',
              arabicMotto: parsed.arabicMotto || d.status || '',
            };
          }
          return {
            id: String(d.id).replace(/^pillar_/, ''),
            name: d.title,
            englishTitle: d.file_number || '',
            desc: d.date || '',
            arabicMotto: d.status || '',
            colorName: 'emerald',
          };
        });

      const telemetryRow = allDocs.find((d) => d.category === 'Telemetry' && d.id === 'telemetry_settings');
      if (telemetryRow?.file_url) {
        const parsedTelemetry = safeParseJson(telemetryRow.file_url, null);
        if (parsedTelemetry && typeof parsedTelemetry === 'object') {
          currentDb.telemetry = parsedTelemetry;
        }
      }
      updatedSections++;
      console.log(`[Supabase Sync] Synced documents (pillars: ${currentDb.pillars.length}, resolutions: ${latestResolutions.length})`);
    } else if (docsRes.error) {
      console.warn('[Supabase Sync] documents warning:', docsRes.error.message);
    }

    // 12. Student Inquiries
    if (!inquiriesRes.error && Array.isArray(inquiriesRes.data)) {
      currentDb.inquiries = inquiriesRes.data.map((d) => ({
        id: d.id,
        name: d.name,
        email: d.email,
        category: d.category,
        message: d.message,
        status: d.status || 'Pending',
        createdAt: d.created_at ? new Date(d.created_at).toISOString().replace('T', ' ').substring(0, 16) : '',
      }));
      updatedSections++;
    } else if (inquiriesRes.error) {
      console.warn('[Supabase Sync] student_inquiries warning:', inquiriesRes.error.message);
    }

    if (updatedSections === 0) {
      console.warn('[Supabase Sync] No tables synced successfully; keeping existing db.json untouched.');
      return;
    }

    writeJsonAtomic(dbPath, currentDb);
    console.log(
      `[Supabase Sync] Synced ${updatedSections} sections to ${dbPath} in ${Date.now() - t0}ms. Size: ${fs.statSync(dbPath).size} bytes`
    );
  } catch (err) {
    console.error('[Supabase Sync] Error during sync:', err?.message || err);
  }
}

fullSync().finally(() => {
  process.exit(0);
});
