import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  AppDatabase,
  Leader,
  CoreCommitteePoster,
  NIICSInCharge,
  Program,
  HighlightItem,
  Wing,
  WingProgram,
  Announcement,
  HomepageContent,
  ContactSettings,
  CAUResolution,
  StudentInquiry,
  PillarItem,
  TelemetrySettings,
  SocialLink,
  Banner,
  BannerOrientation,
} from '../types';
import { initialDatabase, defaultTelemetrySettings } from '../defaultData';

export type StorageBucket =
  | 'events'
  | 'notices'
  | 'activities'
  | 'members'
  | 'gallery'
  | 'posters'
  | 'documents'
  | 'logos';

/**
 * Upload an image or file to Supabase Storage with bucket routing
 * Returns the public URL of the uploaded asset
 */
function getExtensionFromMimeOrName(file: File): string {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'image/svg+xml') return 'svg';
  if (mime === 'image/avif') return 'avif';
  if (mime === 'application/pdf') return 'pdf';
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (ext === 'heic' || ext === 'heif' || ext === 'jfif' || ext === 'jpeg') return 'jpg';
  return ext || 'jpg';
}

function getNormalizedMimeType(file: File): string {
  const mime = (file.type || '').toLowerCase();
  if (mime && (mime.startsWith('image/') || mime === 'application/pdf' || mime.includes('word'))) {
    if (mime === 'image/jpg') return 'image/jpeg';
    if (mime === 'image/heic' || mime === 'image/heif') return 'image/jpeg';
    return mime;
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'avif') return 'image/avif';
  if (ext === 'pdf') return 'application/pdf';
  return 'image/jpeg';
}

function formatSupabaseErrorMessage(error: any, contextLabel: string): string {
  const rawMsg = error?.message || error?.error_description || String(error || 'Unknown Supabase error');
  const lower = rawMsg.toLowerCase();
  const code = String(error?.code || error?.statusCode || '');

  if (code === '42501' || lower.includes('row-level security') || lower.includes('violates row-level security')) {
    return `${contextLabel}: Permission blocked by Supabase RLS policy. Please sign in with your Supabase Admin email/password (or verify admin_profiles & storage policies).`;
  }
  if (lower.includes('invalid api key') || lower.includes('jwt') || code === '401' || lower.includes('unauthorized')) {
    return `${contextLabel}: Supabase authentication/API key rejected (${rawMsg}). Check VITE_SUPABASE_ANON_KEY and login session.`;
  }
  if (lower.includes('mime type') || lower.includes('not supported')) {
    return `${contextLabel}: File format rejected by bucket (${rawMsg}). Please upload JPG, PNG, or WebP.`;
  }
  if (lower.includes('payload too large') || lower.includes('exceeded the maximum allowed size')) {
    return `${contextLabel}: Image exceeds Supabase Storage bucket size limit (${rawMsg}).`;
  }
  if (lower.includes('bucket not found') || lower.includes('nosuchbucket')) {
    return `${contextLabel}: Storage bucket not found. Run supabase/storage-setup.sql in Supabase SQL Editor.`;
  }
  return `${contextLabel}: ${rawMsg}`;
}

export async function uploadToSupabaseStorage(
  file: File,
  bucket: StorageBucket = 'gallery'
): Promise<{ success: boolean; url?: string; path?: string; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const contentType = getNormalizedMimeType(file);
    const fileExt = getExtensionFromMimeOrName(file);
    const cleanFileName = (file.name || 'image')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40)
      .toLowerCase() || 'asset';
    const uniqueSuffix = Math.random().toString(36).slice(2, 6);
    const filePath = `${Date.now()}_${uniqueSuffix}_${cleanFileName}.${fileExt}`;

    let { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType,
      });

    // If bucket not found, attempt to auto-create public bucket and retry (only works if policy permits)
    if (
      uploadError &&
      (uploadError.message?.toLowerCase().includes('bucket not found') ||
        uploadError.message?.toLowerCase().includes('nosuchbucket') ||
        (uploadError as any).statusCode === '404')
    ) {
      try {
        const { error: createErr } = await supabase.storage.createBucket(bucket, { public: true });
        if (!createErr) {
          const retry = await supabase.storage.from(bucket).upload(filePath, file, {
            cacheControl: '3600',
            upsert: true,
            contentType,
          });
          uploadError = retry.error;
        }
      } catch (createErr) {
        console.warn(`[Supabase Storage] Auto-create bucket '${bucket}' error:`, createErr);
      }
    }

    if (uploadError) {
      const friendlyMsg = formatSupabaseErrorMessage(uploadError, `Storage (${bucket})`);
      console.error(`[Supabase Storage / ${bucket}] Upload failed:`, uploadError.message, uploadError);
      return { success: false, message: friendlyMsg };
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

    return {
      success: true,
      url: data.publicUrl,
      path: filePath,
    };
  } catch (err: any) {
    console.error(`[Supabase Storage / ${bucket}] Unexpected error:`, err?.message || err);
    return { success: false, message: formatSupabaseErrorMessage(err, `Storage (${bucket})`) };
  }
}

/**
 * Remove an old asset from Supabase Storage by its public URL or path
 */
export async function deleteFromSupabaseStorage(
  publicUrlOrPath: string,
  bucket: StorageBucket = 'gallery'
): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured || !publicUrlOrPath) return false;

  try {
    let filePath = publicUrlOrPath;
    if (publicUrlOrPath.startsWith('http')) {
      const urlObj = new URL(publicUrlOrPath);
      const marker = `/storage/v1/object/public/${bucket}/`;
      const pathParts = urlObj.pathname.split(marker);
      if (pathParts.length < 2) return false;
      filePath = decodeURIComponent(pathParts[1]);
    }

    const { error } = await supabase.storage.from(bucket).remove([filePath]);
    if (error) {
      console.warn(`[Supabase Storage / ${bucket}] Delete file warning:`, error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(`[Supabase Storage / ${bucket}] Error deleting storage file:`, err);
    return false;
  }
}

/**
 * Fetch all content directly from Supabase PostgreSQL tables
 */
export async function fetchContentFromSupabase(): Promise<AppDatabase | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  try {
    const client = supabase;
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
      client.from('site_settings').select('*').eq('id', 'central').maybeSingle(),
      client.from('events').select('*').order('date', { ascending: false }),
      client.from('notices').select('*').order('is_pinned', { ascending: false }),
      client.from('activities').select('*').order('date', { ascending: false }),
      client.from('members').select('*').order('created_at', { ascending: true }),
      client.from('niics_directors').select('*').order('created_at', { ascending: true }),
      client.from('wings').select('*').order('name', { ascending: true }),
      client.from('documents').select('*').order('created_at', { ascending: false }),
      client.from('student_inquiries').select('*').order('created_at', { ascending: false }),
      client.from('socialmedia').select('*').order('display_order', { ascending: true }),
      client.from('core_committee_posters').select('*').order('tenure', { ascending: false }),
      client.from('wing_programs').select('*').order('date', { ascending: false }),
      client.from('banners').select('*').order('display_order', { ascending: true }),
    ]);

    // Check if ALL primary reads failed (e.g., invalid API key, offline, network blocked)
    const primaryResults = [
      settingsRes,
      eventsRes,
      noticesRes,
      membersRes,
      wingsRes,
      postersRes,
      bannersRes,
    ];
    const allPrimaryFailed = primaryResults.every((r) => Boolean(r.error));
    if (allPrimaryFailed) {
      console.warn('[Supabase DB] All primary table queries failed:', {
        settings: settingsRes.error?.message,
        events: eventsRes.error?.message,
        banners: bannersRes.error?.message,
        posters: postersRes.error?.message,
      });
      return null;
    }

    if (eventsRes.error || noticesRes.error || membersRes.error || wingsRes.error || bannersRes.error || postersRes.error) {
      console.warn('[Supabase DB] Partial table query warnings:', {
        events: eventsRes.error?.message,
        notices: noticesRes.error?.message,
        members: membersRes.error?.message,
        wings: wingsRes.error?.message,
        banners: bannersRes.error?.message,
        posters: postersRes.error?.message,
      });
    }

    const settings = settingsRes.data;

    const homepage: HomepageContent = {
      heroTitle: settings?.hero_title || 'ANJUMAN-E-HUDA',
      heroSubtitle:
        settings?.hero_subtitle ||
        'The official apex central student organization steering intellectual vigor, cultural distinction, and student welfare across campus.',
      heroBadge: settings?.hero_badge || 'OFFICIAL APEX STUDENT BODY',
      heroBgUrl:
        settings?.hero_bg_url ||
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1920&q=80',
      ctaMissionLabel: 'Union Charters & Mission',
      ctaProgramsLabel: 'Central Initiatives Calendar',
      aboutText:
        settings?.about_text ||
        'Founded in 1994, ANJUMAN-E-HUDA is the premier central student union orchestrating moral excellence, scholarly dialogues, community aid, and multidisciplinary competitions.',
      vision:
        settings?.vision ||
        'To nurture morally grounded, intellectually versatile leaders who enrich civil society and advance scholarly excellence.',
      mission:
        settings?.mission ||
        'Upholding student welfare through collaborative leadership, ethical representation, and progressive educational engagement.',
    };

    const leaders: Leader[] = (membersRes.data || [])
      .map((m: any) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        tenure: m.tenure || '2026-27',
        photo: m.photo || '',
        department: m.department,
        quote: m.quote,
        email: m.email,
        phone: m.phone,
        order: typeof m.order_index === 'number' ? m.order_index : (typeof m.order === 'number' ? m.order : undefined),
      }))
      .sort((a: Leader, b: Leader) => (a.order ?? 999) - (b.order ?? 999));

    const niicsInCharge: NIICSInCharge[] = (niicsRes.data || []).map((n: any) => ({
      id: n.id,
      name: n.name,
      designation: n.designation,
      tenure: n.tenure || '2026-27',
      photo: n.photo || '',
      department: n.department || 'Central NIICS In-Charge & Academic Harmonization',
      jurisdiction: n.jurisdiction || '',
      campuses: Array.isArray(n.campuses) ? n.campuses : [],
      quote: n.quote || '',
      email: n.email || '',
      phone: n.phone || '',
      officeLocation: n.office_location || '',
    }));

    const programs: Program[] = (eventsRes.data || []).map((e: any) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      banner: e.banner || '',
      date: e.date,
      time: e.time,
      venue: e.venue,
      description: e.description || '',
      tags: e.tags || [],
      status: e.status,
      registrationLink: e.registration_link,
    }));

    const announcements: Announcement[] = (noticesRes.data || []).map((n: any) => {
      const img = n.image_url || n.file_url || '';
      const file = n.file_url || n.image_url || '';
      return {
        id: n.id,
        title: n.title,
        category: n.category,
        date: n.date,
        summary: n.summary,
        imageUrl: img,
        fileUrl: file,
        isPinned: Boolean(n.is_pinned),
        urgency: n.urgency,
      };
    });

    const highlights: HighlightItem[] = (activitiesRes.data || []).map((a: any) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      imageUrl: a.image_url,
      date: a.date,
      description: a.description || '',
      tags: a.tags || [],
    }));

    const wings: Wing[] = (wingsRes.data || []).map((w: any) => {
      const parsedChairman = typeof w.chairman === 'string' ? JSON.parse(w.chairman) : (w.chairman || {});
      const parsedConvener = typeof w.convener === 'string' ? JSON.parse(w.convener) : (w.convener || {});
      const chairmanPhoto = w.chairman_photo || parsedChairman.photo || '';
      const convenerPhoto = w.convener_photo || parsedConvener.photo || '';

      return {
        id: w.id,
        name: w.name,
        shortName: w.short_name,
        description: w.description || '',
        iconName: w.icon_name || 'BookOpen',
        status: w.status,
        currentTenure: w.current_tenure,
        chairman: {
          name: parsedChairman.name || '',
          contact: parsedChairman.contact || '',
          photo: chairmanPhoto,
        },
        chairmanPhoto,
        convener: {
          name: parsedConvener.name || '',
          contact: parsedConvener.contact || '',
          photo: convenerPhoto,
        },
        convenerPhoto,
        history: Array.isArray(w.history) ? w.history : [],
      };
    });

    const allDocs = Array.isArray(docsRes.data) ? docsRes.data : [];

    const latestResolutions: CAUResolution[] = allDocs
      .filter((d: any) => d.category === 'CAU Resolution' || d.category === 'Resolution')
      .map((d: any) => ({
        id: d.id,
        title: d.title,
        date: d.date || '',
        fileNumber: d.file_number || '',
        status: d.status || 'Adopted',
      }));

    // Reuse single documents fetch for Pillars (respect legitimate empty array when docsRes succeeded)
    const pillars: PillarItem[] = !docsRes.error
      ? allDocs
          .filter((d: any) => d.category === 'Pillar')
          .sort((a: any, b: any) => String(a.created_at || '').localeCompare(String(b.created_at || '')))
          .map((d: any) => {
            try {
              const parsed = JSON.parse(d.file_url) as PillarItem;
              return {
                ...parsed,
                id: parsed.id || d.id.replace(/^pillar_/, ''),
                name: parsed.name || d.title,
                englishTitle: parsed.englishTitle || d.file_number || '',
                desc: parsed.desc || d.date || '',
                arabicMotto: parsed.arabicMotto || d.status || '',
              };
            } catch {
              return {
                id: d.id.replace(/^pillar_/, ''),
                name: d.title,
                englishTitle: d.file_number || '',
                desc: d.date || '',
                arabicMotto: d.status || '',
                colorName: 'emerald',
              };
            }
          })
      : (initialDatabase.pillars || []);

    // Reuse single documents fetch for Telemetry
    let telemetry: TelemetrySettings = initialDatabase.telemetry || defaultTelemetrySettings;
    const telemetryRow = allDocs.find((d: any) => d.category === 'Telemetry' && d.id === 'telemetry_settings');
    if (telemetryRow?.file_url) {
      try {
        telemetry = JSON.parse(telemetryRow.file_url) as TelemetrySettings;
      } catch {}
    }

    const inquiries: StudentInquiry[] = (!inquiriesRes.error && Array.isArray(inquiriesRes.data))
      ? inquiriesRes.data.map((d: any) => ({
          id: d.id,
          name: d.name,
          email: d.email,
          category: d.category,
          message: d.message,
          status: (d.status as StudentInquiry['status']) || 'Pending',
          createdAt: d.created_at ? new Date(d.created_at).toISOString().replace('T', ' ').substring(0, 16) : '',
        }))
      : [];

    // Social links: try legacy alias 'social_media' only if 'socialmedia' errored; respect legitimate empty []
    let finalSocialData = socialRes.data;
    let finalSocialError = socialRes.error;
    if (finalSocialError) {
      const socialFallback = await client
        .from('social_media')
        .select('*')
        .order('display_order', { ascending: true });
      finalSocialData = socialFallback.data;
      finalSocialError = socialFallback.error;
    }
    const socialLinks: SocialLink[] = !finalSocialError && Array.isArray(finalSocialData)
      ? finalSocialData.map((item: any) => ({
          id: item.id,
          platform: item.platform,
          url: item.url,
          icon: (item.icon || 'globe').toLowerCase(),
          isActive: item.is_active !== false,
          displayOrder: item.display_order ?? 0,
        }))
      : (initialDatabase.socialLinks || []);

    // Core Committee Posters: respect legitimate empty array when table query succeeds
    const coreCommitteePosters: CoreCommitteePoster[] = !postersRes.error && Array.isArray(postersRes.data)
      ? postersRes.data.map((p: any) => ({
          id: p.id,
          tenure: p.tenure,
          posterUrl: p.poster_url || p.posterUrl,
          title: p.title || `Core Committee ${p.tenure}`,
          description: p.description || '',
          uploadedAt: p.created_at || p.uploadedAt || '',
        }))
      : (initialDatabase.coreCommitteePosters || []);

    // Wing Programs: respect legitimate empty array when table query succeeds
    const wingPrograms: WingProgram[] = !wpRes.error && Array.isArray(wpRes.data)
      ? wpRes.data.map((wp: any) => ({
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
          createdAt: wp.created_at || wp.createdAt || '',
        }))
      : (initialDatabase.wingPrograms || []);

    // Banners: respect legitimate empty array when table query succeeds (do NOT resurrect defaults!)
    const banners: Banner[] = !bannersRes.error && Array.isArray(bannersRes.data)
      ? bannersRes.data.map((b: any) => ({
          id: b.id,
          title: b.title || '',
          imageUrl: b.image_url || b.imageUrl,
          imageUrl2: b.image_url_2 || b.image_url2 || b.imageUrl2 || undefined,
          title2: b.title_2 || b.title2 || undefined,
          linkUrl: b.link_url || b.linkUrl || '',
          linkUrl2: b.link_url_2 || b.link_url2 || b.linkUrl2 || undefined,
          orientation: (b.orientation === 'portrait' ? 'portrait' : 'landscape') as BannerOrientation,
          displayOrder: typeof b.display_order === 'number' ? b.display_order : 1,
          isActive: b.is_active !== undefined ? b.is_active : true,
          createdAt: b.created_at || b.createdAt || new Date().toISOString(),
          fileSizeKb: b.file_size_kb,
          fileSizeKb2: b.file_size_kb_2 || b.file_size_kb2 || undefined,
        }))
      : (initialDatabase.banners || []);

    return {
      homepage,
      announcements,
      leaders,
      coreCommitteePosters,
      niicsInCharge,
      programs,
      highlights,
      wings,
      wingPrograms,
      inquiries,
      pillars,
      telemetry,
      socialLinks,
      banners,
      achievements: {
        totalAchievements: telemetry.cards?.find((c) => c.id === 'stat-achievements')?.value || 142,
        totalOutreachInitiatives: 120,
        eventsOrganized: telemetry.cards?.find((c) => c.id === 'stat-programs')?.value || 310,
        activeMembers: telemetry.cards?.find((c) => c.id === 'stat-scholars')?.value || 15,
        items: [],
      },
      cau: {
        constitutionSummary:
          'The Central Advisory Union charter balances collegiate representation with democratic governance.',
        councilMembersCount: 24,
        sessionTerm: '2026-27',
        latestResolutions,
      },
      rankings: {
        topWings: [],
        topParticipants: [],
      },
      contactSettings: {
        campusAddress:
          settings?.campus_address &&
          settings.campus_address !== 'Central Secretariat Quadrangle, Gate 4, Main Campus, Chemmad, Kerala 676306' &&
          !settings.campus_address.includes('Gate 4')
            ? settings.campus_address
            : 'Darul Huda Islamic University',
        officialEmail:
          settings?.official_email &&
          settings.official_email !== 'central.union@anjumanehuda.org' &&
          settings.official_email !== 'secretariat@anjumanehuda.org'
            ? settings.official_email
            : 'anjumanehuda@dhiu.in',
        helplinePhone: settings?.helpline_phone || '+91 98765 43210',
        secondaryPhone: settings?.secondary_phone || '+91 98765 43211',
        officeHours: settings?.office_hours || 'Mon - Sat: 08:30 AM - 05:30 PM (IST)',
        emergencyDesk: settings?.emergency_desk || 'Student Affairs Room 102 (24/7 Helpline available)',
      },
    };
  } catch (err: any) {
    console.warn('[Supabase DB] Failed to fetch content from Supabase:', err?.message || err);
    return null;
  }
}

/**
 * Seed all default initial records into Supabase PostgreSQL tables
 */
export async function seedSupabaseDatabase(db: AppDatabase): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;

  try {
    // 1. Site Settings
    await saveHomepageInSupabase(db.homepage);
    if (db.contactSettings) {
      await updateContactSettingsInSupabase(db.contactSettings);
    }

    // 2. Leaders
    for (const leader of db.leaders) {
      await saveLeaderInSupabase(leader, leader.id);
    }

    // 3. NIICS In-Charge
    for (const item of db.niicsInCharge || []) {
      await saveNIICSInChargeInSupabase(item, item.id);
    }

    // 4. Programs / Events
    for (const prog of db.programs) {
      await saveProgramInSupabase(prog, prog.id);
    }

    // 5. Announcements / Notices
    for (const ann of db.announcements) {
      await saveAnnouncementInSupabase(ann, ann.id);
    }

    // 6. Activities / Highlights
    for (const hl of db.highlights) {
      await saveHighlightInSupabase(hl, hl.id);
    }

    // 7. Wings
    for (const w of db.wings) {
      await saveWingInSupabase(w, w.id);
    }

    // 8. Documents / CAU
    for (const res of db.cau.latestResolutions) {
      await saveCAUResolutionInSupabase(res, res.id);
    }

    // 9. Foundational Pillars
    if (db.pillars && db.pillars.length > 0) {
      for (const p of db.pillars) {
        await savePillarInSupabase(p, p.id);
      }
    }

    return true;
  } catch (err) {
    console.error('[Supabase DB] Error seeding database:', err);
    return false;
  }
}

/* =========================================================================
   HOMEPAGE & SETTINGS CRUD
========================================================================= */

export async function saveHomepageInSupabase(data: Partial<HomepageContent>): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;

  try {
    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (data.heroTitle !== undefined) updatePayload.hero_title = data.heroTitle;
    if (data.heroSubtitle !== undefined) updatePayload.hero_subtitle = data.heroSubtitle;
    if (data.heroBadge !== undefined) updatePayload.hero_badge = data.heroBadge;
    if (data.heroBgUrl !== undefined) updatePayload.hero_bg_url = data.heroBgUrl;
    if (data.aboutText !== undefined) updatePayload.about_text = data.aboutText;
    if (data.vision !== undefined) updatePayload.vision = data.vision;
    if (data.mission !== undefined) updatePayload.mission = data.mission;

    const { error } = await supabase
      .from('site_settings')
      .upsert({ id: 'central', ...updatePayload });

    if (error) {
      console.error('[Supabase DB / site_settings] Update homepage failed:', error.message);
      return false;
    }
    return true;
  } catch (err: any) {
    console.error('[Supabase DB / site_settings] Error updating homepage:', err);
    return false;
  }
}

export async function updateContactSettingsInSupabase(data: Partial<ContactSettings>): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;

  try {
    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (data.campusAddress !== undefined) updatePayload.campus_address = data.campusAddress;
    if (data.officialEmail !== undefined) updatePayload.official_email = data.officialEmail;
    if (data.helplinePhone !== undefined) updatePayload.helpline_phone = data.helplinePhone;
    if (data.secondaryPhone !== undefined) updatePayload.secondary_phone = data.secondaryPhone;
    if (data.officeHours !== undefined) updatePayload.office_hours = data.officeHours;
    if (data.emergencyDesk !== undefined) updatePayload.emergency_desk = data.emergencyDesk;

    const { error } = await supabase
      .from('site_settings')
      .upsert({ id: 'central', ...updatePayload });

    if (error) {
      console.error('[Supabase DB / site_settings] Update contact settings failed:', error.message);
      return false;
    }
    return true;
  } catch (err: any) {
    console.error('[Supabase DB / site_settings] Error updating contact settings:', err);
    return false;
  }
}

/* =========================================================================
   LEADERS / MEMBERS CRUD (Table: members)
========================================================================= */

export async function saveLeaderInSupabase(
  leader: Leader | Omit<Leader, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: Leader; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const leaderId = id || ('id' in leader && leader.id ? leader.id : `mbr_${Date.now()}`);
    const parsedOrder =
      typeof leader.order === 'number' && Number.isFinite(leader.order)
        ? Math.round(leader.order)
        : leader.order !== undefined &&
            leader.order !== null &&
            String(leader.order).trim() !== '' &&
            Number.isFinite(Number(leader.order))
          ? Math.round(Number(leader.order))
          : null;

    const row: Record<string, any> = {
      id: leaderId,
      name: (leader.name || '').trim(),
      role: (leader.role || '').trim(),
      tenure: (leader.tenure || '2026-27').trim(),
      photo: leader.photo || '',
      department: (leader.department || '').trim(),
      quote: leader.quote || '',
      email: leader.email || '',
      phone: leader.phone || '',
      order_index: parsedOrder,
      updated_at: new Date().toISOString(),
    };

    let { error } = await supabase.from('members').upsert(row);

    // Gracefully retry if optional columns are missing from the Supabase schema cache
    for (let attempt = 0; attempt < 3 && error?.message; attempt++) {
      const missingColMatch =
        error.message.match(/Could not find the '([^']+)' column/i) ||
        error.message.match(/column "([^"]+)" of relation "members" does not exist/i);
      const missingCol = missingColMatch?.[1];
      if (missingCol && (missingCol === 'order_index' || missingCol === 'updated_at')) {
        delete row[missingCol];
        const retry = await supabase.from('members').upsert(row);
        error = retry.error;
      } else if (error.message.includes('order_index') && 'order_index' in row) {
        delete row.order_index;
        const retry = await supabase.from('members').upsert(row);
        error = retry.error;
      } else {
        break;
      }
    }

    if (error) {
      const friendlyMsg = formatSupabaseErrorMessage(error, 'Leadership save (members)');
      console.error('[Supabase DB / members] Save leader failed:', error.message, error);
      return { success: false, message: friendlyMsg };
    }

    return {
      success: true,
      data: {
        ...leader,
        id: leaderId,
        photo: row.photo,
        order: parsedOrder ?? undefined,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / members] Unexpected save error:', err);
    return { success: false, message: formatSupabaseErrorMessage(err, 'Leadership save (members)') };
  }
}

export async function deleteLeaderInSupabase(
  id: string,
  photoUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('members').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / members] Delete leader failed:', error.message);
      return { success: false, message: error.message };
    }

    // Clean up media in Storage if applicable
    if (photoUrl && photoUrl.includes('supabase.co')) {
      await deleteFromSupabaseStorage(photoUrl, 'members');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / members] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete leader' };
  }
}

/* =========================================================================
   CORE COMMITTEE POSTERS CRUD (Table: core_committee_posters)
========================================================================= */

export const CORE_COMMITTEE_POSTERS_SQL_SCHEMA = `-- 1. Create Core Committee Posters table in Supabase
CREATE TABLE IF NOT EXISTS public.core_committee_posters (
    id TEXT PRIMARY KEY,
    tenure TEXT NOT NULL,
    poster_url TEXT NOT NULL,
    title TEXT,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.core_committee_posters ENABLE ROW LEVEL SECURITY;

-- 3. Create Public Read Policy (safe to re-run)
DROP POLICY IF EXISTS "Public Read Access for Core Committee Posters" ON public.core_committee_posters;
CREATE POLICY "Public Read Access for Core Committee Posters"
ON public.core_committee_posters FOR SELECT USING (true);

-- 4. Create Full Access Policy for Admin Operations (safe to re-run)
DROP POLICY IF EXISTS "Allow All Operations on Core Committee Posters" ON public.core_committee_posters;
CREATE POLICY "Allow All Operations on Core Committee Posters"
ON public.core_committee_posters FOR ALL USING (true) WITH CHECK (true);

-- 5. Add order_index column to members table for duty & post ranking
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS order_index INTEGER DEFAULT 999;
CREATE INDEX IF NOT EXISTS idx_members_order_index ON public.members (order_index ASC);
`;

export const LEADERSHIP_ORDER_SQL_SCHEMA = `-- Add order_index column to members table for duty & post ranking
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS order_index INTEGER DEFAULT 999;
CREATE INDEX IF NOT EXISTS idx_members_order_index ON public.members (order_index ASC);
`;

export async function saveCoreCommitteePosterInSupabase(
  poster: CoreCommitteePoster | Omit<CoreCommitteePoster, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: CoreCommitteePoster; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const posterId = id || ('id' in poster && poster.id ? poster.id : `ccp_${Date.now()}`);
    const row = {
      id: posterId,
      tenure: poster.tenure,
      poster_url: poster.posterUrl,
      title: poster.title || `Core Committee ${poster.tenure}`,
      description: poster.description || '',
    };

    const { error } = await supabase.from('core_committee_posters').upsert(row);
    if (error) {
      const friendlyMsg = formatSupabaseErrorMessage(error, 'Core Committee Poster save');
      console.warn('[Supabase DB / core_committee_posters] Upsert warning:', error.message, error);
      return { success: false, message: friendlyMsg };
    }

    return {
      success: true,
      data: {
        id: posterId,
        tenure: poster.tenure,
        posterUrl: poster.posterUrl,
        title: poster.title || `Core Committee ${poster.tenure}`,
        description: poster.description || '',
        uploadedAt: new Date().toISOString(),
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / core_committee_posters] Error:', err);
    return { success: false, message: formatSupabaseErrorMessage(err, 'Core Committee Poster save') };
  }
}

export async function deleteCoreCommitteePosterInSupabase(
  id: string,
  posterUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('core_committee_posters').delete().eq('id', id);
    if (error) {
      console.warn('[Supabase DB / core_committee_posters] Delete error:', error.message);
      return { success: false, message: error.message };
    }

    if (posterUrl && posterUrl.includes('supabase.co')) {
      await deleteFromSupabaseStorage(posterUrl, 'posters');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / core_committee_posters] Error:', err);
    return { success: false, message: err?.message || 'Failed to delete poster' };
  }
}

/* =========================================================================
   PROGRAMS / EVENTS CRUD (Table: events)
========================================================================= */

export async function saveProgramInSupabase(
  program: Program | Omit<Program, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: Program; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const programId = id || ('id' in program && program.id ? program.id : `evt_${Date.now()}`);
    const row = {
      id: programId,
      title: program.title,
      category: program.category,
      banner: program.banner || '',
      date: program.date,
      time: program.time,
      venue: program.venue,
      description: program.description || '',
      tags: program.tags || [],
      status: program.status || 'Upcoming',
      registration_link: program.registrationLink || '',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('events').upsert(row);
    if (error) {
      console.error('[Supabase DB / events] Save program failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: programId,
        ...program,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / events] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save event' };
  }
}

export async function deleteProgramInSupabase(
  id: string,
  bannerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / events] Delete program failed:', error.message);
      return { success: false, message: error.message };
    }

    if (bannerUrl && bannerUrl.includes('supabase.co')) {
      await deleteFromSupabaseStorage(bannerUrl, 'events');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / events] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete program' };
  }
}

/* =========================================================================
   ANNOUNCEMENTS / NOTICES CRUD (Table: notices)
========================================================================= */

export async function saveAnnouncementInSupabase(
  ann: Announcement | Omit<Announcement, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: Announcement; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const annId = id || ('id' in ann && ann.id ? ann.id : `not_${Date.now()}`);
    const imgUrl = (ann as any).imageUrl || ann.fileUrl || '';
    const fUrl = ann.fileUrl || (ann as any).imageUrl || '';

    // First attempt to save with both image_url and file_url
    const rowWithBoth: any = {
      id: annId,
      title: ann.title,
      category: ann.category,
      date: ann.date,
      summary: ann.summary,
      file_url: fUrl,
      image_url: imgUrl,
      is_pinned: Boolean(ann.isPinned),
      urgency: ann.urgency || 'normal',
      updated_at: new Date().toISOString(),
    };

    let { error } = await supabase.from('notices').upsert(rowWithBoth);

    // If error indicates image_url column doesn't exist yet, gracefully fall back to file_url only
    if (error && error.message && (error.message.includes('image_url') || error.message.includes('column'))) {
      console.warn('[Supabase DB / notices] image_url column not found in schema, falling back to file_url:', error.message);
      const rowFallback = {
        id: annId,
        title: ann.title,
        category: ann.category,
        date: ann.date,
        summary: ann.summary,
        file_url: fUrl || imgUrl,
        is_pinned: Boolean(ann.isPinned),
        urgency: ann.urgency || 'normal',
        updated_at: new Date().toISOString(),
      };
      const fallbackRes = await supabase.from('notices').upsert(rowFallback);
      error = fallbackRes.error;
    }

    if (error) {
      console.error('[Supabase DB / notices] Save notice failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: annId,
        ...ann,
        imageUrl: imgUrl,
        fileUrl: fUrl,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / notices] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save notice' };
  }
}

export async function deleteAnnouncementInSupabase(
  id: string,
  fileUrl?: string,
  imageUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('notices').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / notices] Delete notice failed:', error.message);
      return { success: false, message: error.message };
    }

    const urlToDelete = fileUrl || imageUrl;
    if (urlToDelete && urlToDelete.includes('supabase.co')) {
      await deleteFromSupabaseStorage(urlToDelete, 'notices');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / notices] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete notice' };
  }
}

/* =========================================================================
   HIGHLIGHTS / ACTIVITIES CRUD (Table: activities)
========================================================================= */

export async function saveHighlightInSupabase(
  item: HighlightItem | Omit<HighlightItem, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: HighlightItem; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const actId = id || ('id' in item && item.id ? item.id : `act_${Date.now()}`);
    const row = {
      id: actId,
      title: item.title,
      category: item.category,
      image_url: item.imageUrl,
      date: item.date,
      description: item.description || '',
      tags: item.tags || [],
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('activities').upsert(row);
    if (error) {
      console.error('[Supabase DB / activities] Save highlight failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: actId,
        ...item,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / activities] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save highlight' };
  }
}

export async function deleteHighlightInSupabase(
  id: string,
  imageUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('activities').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / activities] Delete activity failed:', error.message);
      return { success: false, message: error.message };
    }

    if (imageUrl && imageUrl.includes('supabase.co')) {
      await deleteFromSupabaseStorage(imageUrl, 'activities');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / activities] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete activity' };
  }
}

/* =========================================================================
   WINGS CRUD (Table: wings)
========================================================================= */

export async function saveWingInSupabase(
  wing: Wing | Omit<Wing, 'id'>,
  id?: string,
  oldChairmanPhoto?: string,
  oldConvenerPhoto?: string
): Promise<{ success: boolean; data?: Wing; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const wingId = id || ('id' in wing && wing.id ? wing.id : `wing_${Date.now()}`);
    const chairmanPhoto = wing.chairman?.photo || wing.chairmanPhoto || (wing as any).manager?.photo || '';
    const convenerPhoto = wing.convener?.photo || wing.convenerPhoto || '';

    const chairmanObj = {
      name: wing.chairman?.name || (wing as any).manager?.name || '',
      contact: wing.chairman?.contact || (wing as any).manager?.contact || '',
      photo: chairmanPhoto,
    };

    const convenerObj = {
      name: wing.convener?.name || '',
      contact: wing.convener?.contact || '',
      photo: convenerPhoto,
    };

    const baseRow: Record<string, any> = {
      id: wingId,
      name: wing.name,
      short_name: wing.shortName,
      description: wing.description || '',
      icon_name: wing.iconName || 'BookOpen',
      status: wing.status || 'Active',
      current_tenure: wing.currentTenure || '2026-27',
      chairman: chairmanObj,
      convener: convenerObj,
      history: wing.history || [],
      updated_at: new Date().toISOString(),
    };

    // First attempt to upsert with dedicated photo columns
    let { error } = await supabase.from('wings').upsert({
      ...baseRow,
      chairman_photo: chairmanPhoto || null,
      convener_photo: convenerPhoto || null,
    });

    if (error && error.message && (error.message.includes('chairman_photo') || error.message.includes('convener_photo') || error.message.includes('column'))) {
      // Fallback: save without specific columns (stores inside JSONB chairman/convener)
      const fallbackRow = { ...baseRow };
      if (error.message.includes('updated_at')) delete fallbackRow.updated_at;
      const fallback = await supabase.from('wings').upsert(fallbackRow);
      error = fallback.error;
    }

    if (error) {
      const friendlyMsg = formatSupabaseErrorMessage(error, 'Wing save');
      console.error('[Supabase DB / wings] Save wing failed:', error.message, error);
      return { success: false, message: friendlyMsg };
    }

    // Only remove old photos from Supabase Storage AFTER the database update succeeds
    if (oldChairmanPhoto && oldChairmanPhoto !== chairmanPhoto && oldChairmanPhoto.includes('supabase.co')) {
      try {
        await deleteFromSupabaseStorage(oldChairmanPhoto, 'members');
      } catch (err) {
        console.warn('[Supabase Storage] Could not delete old chairman photo:', err);
      }
    }
    if (oldConvenerPhoto && oldConvenerPhoto !== convenerPhoto && oldConvenerPhoto.includes('supabase.co')) {
      try {
        await deleteFromSupabaseStorage(oldConvenerPhoto, 'members');
      } catch (err) {
        console.warn('[Supabase Storage] Could not delete old convener photo:', err);
      }
    }

    return {
      success: true,
      data: {
        id: wingId,
        ...wing,
        chairman: chairmanObj,
        chairmanPhoto,
        convener: convenerObj,
        convenerPhoto,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / wings] Unexpected save error:', err);
    return { success: false, message: formatSupabaseErrorMessage(err, 'Wing save') };
  }
}

export async function deleteWingInSupabase(
  id: string,
  chairmanPhoto?: string,
  convenerPhoto?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('wings').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / wings] Delete wing failed:', error.message);
      return { success: false, message: error.message };
    }

    // Clean up uploaded photos if stored in Supabase storage
    if (chairmanPhoto && chairmanPhoto.includes('supabase.co')) {
      await deleteFromSupabaseStorage(chairmanPhoto, 'members');
    }
    if (convenerPhoto && convenerPhoto.includes('supabase.co')) {
      await deleteFromSupabaseStorage(convenerPhoto, 'members');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / wings] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete wing' };
  }
}

/* =========================================================================
   WING PROGRAMS CRUD (Table: wing_programs)
========================================================================= */

export const WING_PROGRAMS_SQL_SCHEMA = `-- =========================================================
-- WING PROGRAMS DATABASE SCHEMA (Tailored for Anjuman-e-Huda)
-- Columns: Program Name, Date, Category, Year, Wing
-- =========================================================

CREATE TABLE IF NOT EXISTS public.wing_programs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    wing_id TEXT NOT NULL,
    wing_name TEXT NOT NULL,
    program_name TEXT NOT NULL,      -- 1. Program Name
    date DATE NOT NULL,              -- 2. Date
    category TEXT NOT NULL,          -- 3. Category / Class (Kis ke liye chalaya tha)
    academic_year TEXT NOT NULL,     -- Academic Year (e.g. 2026-27, 2025-26, 2024-25)
    title TEXT,                      -- Backwards compatibility alias
    target_class TEXT,               -- Backwards compatibility alias
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indexes for lightning-fast wing and year filtering
CREATE INDEX IF NOT EXISTS idx_wing_programs_wing_id ON public.wing_programs (wing_id);
CREATE INDEX IF NOT EXISTS idx_wing_programs_academic_year ON public.wing_programs (academic_year);
CREATE INDEX IF NOT EXISTS idx_wing_programs_date ON public.wing_programs (date DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.wing_programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Access for Wing Programs" ON public.wing_programs;
CREATE POLICY "Public Read Access for Wing Programs"
ON public.wing_programs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow All Operations on Wing Programs" ON public.wing_programs;
CREATE POLICY "Allow All Operations on Wing Programs"
ON public.wing_programs FOR ALL USING (true) WITH CHECK (true);
`;

export async function saveWingProgramInSupabase(
  prog: WingProgram | Omit<WingProgram, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: WingProgram; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const progId =
      id ||
      ('id' in prog && prog.id
        ? prog.id
        : `wprog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const row: any = {
      id: progId,
      wing_id: prog.wingId,
      wing_name: prog.wingName || '',
      program_name: prog.title,
      title: prog.title,
      category: prog.targetClass,
      target_class: prog.targetClass,
      date: prog.date,
      academic_year: prog.academicYear,
    };
    if (prog.description) row.description = prog.description;
    if (prog.venue) row.venue = prog.venue;
    if (prog.status) row.status = prog.status;
    if (prog.month) row.month = prog.month;

    let { error } = await supabase.from('wing_programs').upsert(row);
    if (error && error.message?.includes('column')) {
      // Fallback with strictly the 3 core fields + id + wing + year
      const minimalRow = {
        id: progId,
        wing_id: prog.wingId,
        wing_name: prog.wingName || '',
        program_name: prog.title,
        title: prog.title,
        category: prog.targetClass,
        target_class: prog.targetClass,
        date: prog.date,
        academic_year: prog.academicYear,
      };
      const retry = await supabase.from('wing_programs').upsert(minimalRow);
      error = retry.error;
    }

    if (error) {
      console.error('[Supabase DB / wing_programs] Save wing program failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: progId,
        ...prog,
      } as WingProgram,
    };
  } catch (err: any) {
    console.error('[Supabase DB / wing_programs] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save wing program' };
  }
}

export async function saveWingProgramsBulkInSupabase(
  progs: Array<Omit<WingProgram, 'id'>>
): Promise<{ success: boolean; data?: WingProgram[]; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }
  if (!Array.isArray(progs) || progs.length === 0) {
    return { success: false, message: 'No programs provided for bulk save.' };
  }

  try {
    const baseTs = Date.now();
    const withIds: WingProgram[] = progs.map((prog, idx) => ({
      ...prog,
      id: `wprog_${baseTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    }));

    const fullRows = withIds.map((prog) => ({
      id: prog.id,
      wing_id: prog.wingId,
      wing_name: prog.wingName || '',
      program_name: prog.title,
      title: prog.title,
      category: prog.targetClass,
      target_class: prog.targetClass,
      date: prog.date,
      academic_year: prog.academicYear,
      ...(prog.description ? { description: prog.description } : {}),
      ...(prog.venue ? { venue: prog.venue } : {}),
      ...(prog.status ? { status: prog.status } : {}),
      ...(prog.month ? { month: prog.month } : {}),
    }));

    let { error } = await supabase.from('wing_programs').upsert(fullRows);
    if (error && error.message?.includes('column')) {
      const minimalRows = withIds.map((prog) => ({
        id: prog.id,
        wing_id: prog.wingId,
        wing_name: prog.wingName || '',
        program_name: prog.title,
        title: prog.title,
        category: prog.targetClass,
        target_class: prog.targetClass,
        date: prog.date,
        academic_year: prog.academicYear,
      }));
      const retry = await supabase.from('wing_programs').upsert(minimalRows);
      error = retry.error;
    }

    if (error) {
      console.error('[Supabase DB / wing_programs] Bulk save failed:', error.message);
      return { success: false, message: error.message };
    }

    return { success: true, data: withIds };
  } catch (err: any) {
    console.error('[Supabase DB / wing_programs] Unexpected bulk save error:', err);
    return { success: false, message: err?.message || 'Failed to save programs in bulk.' };
  }
}

export async function deleteWingProgramInSupabase(
  id: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('wing_programs').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / wing_programs] Delete wing program failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / wing_programs] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete wing program' };
  }
}

/* =========================================================================
   NIICS IN-CHARGE CRUD (Table: niics_directors)
========================================================================= */

export async function saveNIICSInChargeInSupabase(
  item: NIICSInCharge | Omit<NIICSInCharge, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: NIICSInCharge; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const directorId = id || ('id' in item && item.id ? item.id : `niics_${Date.now()}`);
    const row: Record<string, any> = {
      id: directorId,
      name: (item.name || '').trim(),
      designation: (item.designation || '').trim(),
      tenure: (item.tenure || '2026-27').trim(),
      photo: item.photo || '',
      department: (item.department || '').trim(),
      jurisdiction: item.jurisdiction || '',
      campuses: Array.isArray(item.campuses) ? item.campuses : [],
      quote: item.quote || '',
      email: item.email || '',
      phone: item.phone || '',
      office_location: item.officeLocation || '',
      updated_at: new Date().toISOString(),
    };

    let { error } = await supabase.from('niics_directors').upsert(row);

    // Gracefully retry if optional columns are missing from the Supabase schema cache
    for (let attempt = 0; attempt < 3 && error?.message; attempt++) {
      const missingColMatch =
        error.message.match(/Could not find the '([^']+)' column/i) ||
        error.message.match(/column "([^"]+)" of relation "niics_directors" does not exist/i);
      const missingCol = missingColMatch?.[1];
      if (missingCol && ['updated_at', 'office_location', 'jurisdiction'].includes(missingCol)) {
        delete row[missingCol];
        const retry = await supabase.from('niics_directors').upsert(row);
        error = retry.error;
      } else {
        break;
      }
    }

    if (error) {
      const friendlyMsg = formatSupabaseErrorMessage(error, 'NIICS In-Charge save');
      console.error('[Supabase DB / niics_directors] Save director failed:', error.message, error);
      return { success: false, message: friendlyMsg };
    }

    return {
      success: true,
      data: {
        ...item,
        id: directorId,
        photo: row.photo,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / niics_directors] Unexpected save error:', err);
    return { success: false, message: formatSupabaseErrorMessage(err, 'NIICS In-Charge save') };
  }
}

export async function deleteNIICSInChargeInSupabase(
  id: string,
  photoUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('niics_directors').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / niics_directors] Delete director failed:', error.message);
      return { success: false, message: error.message };
    }

    if (photoUrl && photoUrl.includes('supabase.co')) {
      await deleteFromSupabaseStorage(photoUrl, 'members');
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / niics_directors] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete director' };
  }
}

/* =========================================================================
   DOCUMENTS & CAU RESOLUTIONS CRUD (Table: documents)
========================================================================= */

export async function saveCAUResolutionInSupabase(
  res: CAUResolution | Omit<CAUResolution, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: CAUResolution; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const resId = id || ('id' in res && res.id ? res.id : `res_${Date.now()}`);
    const row = {
      id: resId,
      title: res.title,
      category: 'CAU Resolution',
      file_url: '',
      file_number: res.fileNumber || '',
      date: res.date || '',
      status: res.status || 'Adopted',
    };

    const { error } = await supabase.from('documents').upsert(row);
    if (error) {
      console.error('[Supabase DB / documents] Save resolution failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: resId,
        ...res,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / documents] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save resolution' };
  }
}

export async function deleteCAUResolutionInSupabase(id: string): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('documents').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / documents] Delete resolution failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / documents] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete resolution' };
  }
}

/* =========================================================================
   STUDENT INQUIRIES CRUD (Public INSERT, Admin SELECT/UPDATE/DELETE)
========================================================================= */

export async function fetchInquiriesFromSupabase(): Promise<StudentInquiry[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from('student_inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((d: any) => ({
      id: d.id,
      name: d.name,
      email: d.email,
      category: d.category,
      message: d.message,
      status: (d.status as StudentInquiry['status']) || 'Pending',
      createdAt: d.created_at ? new Date(d.created_at).toISOString().replace('T', ' ').substring(0, 16) : '',
    }));
  } catch {
    return [];
  }
}

export async function addInquiryInSupabase(
  inq: Omit<StudentInquiry, 'id' | 'createdAt' | 'status'>
): Promise<{ success: boolean; data?: StudentInquiry; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }
  try {
    const { data, error } = await supabase
      .from('student_inquiries')
      .insert({
        name: inq.name,
        email: inq.email,
        category: inq.category,
        message: inq.message,
        status: 'Pending',
      })
      .select()
      .single();

    if (error) {
      console.error('[Supabase DB / inquiries] Insert failed:', error.message);
      return { success: false, message: error.message };
    }
    return {
      success: true,
      data: {
        id: data.id,
        name: data.name,
        email: data.email,
        category: data.category,
        message: data.message,
        status: data.status,
        createdAt: data.created_at ? new Date(data.created_at).toISOString().replace('T', ' ').substring(0, 16) : '',
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / inquiries] Unexpected insert error:', err);
    return { success: false, message: err?.message || 'Failed to submit inquiry' };
  }
}

export async function updateInquiryStatusInSupabase(
  id: string,
  status: StudentInquiry['status']
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) return { success: false };
  try {
    const { error } = await supabase
      .from('student_inquiries')
      .update({ status })
      .eq('id', id);
    if (error) {
      console.error('[Supabase DB / inquiries] Update status failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / inquiries] Unexpected update error:', err);
    return { success: false, message: err?.message };
  }
}

export async function deleteInquiryInSupabase(id: string): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) return { success: false };
  try {
    const { error } = await supabase.from('student_inquiries').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / inquiries] Delete inquiry failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / inquiries] Unexpected delete error:', err);
    return { success: false, message: err?.message };
  }
}

/* =========================================================================
   FOUNDATIONAL PILLARS CRUD (Persisted to Supabase PostgreSQL documents table)
========================================================================= */

export async function fetchPillarsFromSupabase(): Promise<PillarItem[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('category', 'Pillar')
      .order('created_at', { ascending: true });

    if (error || !data || data.length === 0) return [];
    return data.map((d: any) => {
      try {
        const parsed = JSON.parse(d.file_url) as PillarItem;
        return {
          ...parsed,
          id: parsed.id || d.id.replace(/^pillar_/, ''),
          name: parsed.name || d.title,
          englishTitle: parsed.englishTitle || d.file_number || '',
          desc: parsed.desc || d.date || '',
          arabicMotto: parsed.arabicMotto || d.status || '',
        };
      } catch {
        return {
          id: d.id.replace(/^pillar_/, ''),
          name: d.title,
          englishTitle: d.file_number || '',
          desc: d.date || '',
          arabicMotto: d.status || '',
          colorName: 'emerald',
        };
      }
    });
  } catch (err) {
    console.error('[Supabase DB / documents] Error fetching pillars:', err);
    return [];
  }
}

export async function savePillarInSupabase(
  pillar: PillarItem,
  existingId?: string
): Promise<{ success: boolean; data?: PillarItem; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }
  try {
    const rawId = existingId || pillar.id || `p_${Date.now()}`;
    const pId = rawId.startsWith('pillar_') ? rawId : `pillar_${rawId}`;
    const pillarPayload: PillarItem = {
      ...pillar,
      id: rawId.replace(/^pillar_/, ''),
    };

    const { error } = await supabase.from('documents').upsert({
      id: pId,
      title: pillarPayload.name,
      category: 'Pillar',
      file_url: JSON.stringify(pillarPayload),
      file_number: pillarPayload.englishTitle,
      date: pillarPayload.desc,
      status: pillarPayload.arabicMotto || '',
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error('[Supabase DB / documents] Save pillar failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true, data: pillarPayload };
  } catch (err: any) {
    console.error('[Supabase DB / documents] Unexpected error saving pillar:', err);
    return { success: false, message: err?.message || 'Failed to save pillar' };
  }
}

export async function deletePillarInSupabase(id: string): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }
  try {
    const rawId = id.replace(/^pillar_/, '');
    const pId = `pillar_${rawId}`;
    // Delete both possible id formats to be safe
    const { error } = await supabase.from('documents').delete().in('id', [pId, id, rawId]);
    if (error) {
      console.error('[Supabase DB / documents] Delete pillar failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / documents] Unexpected error deleting pillar:', err);
    return { success: false, message: err?.message || 'Failed to delete pillar' };
  }
}

/**
 * Real-Time Union Telemetry (Homepage Hero Stats) in Supabase
 */
export async function fetchTelemetryFromSupabase(): Promise<TelemetrySettings | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('category', 'Telemetry')
      .eq('id', 'telemetry_settings')
      .maybeSingle();

    if (error || !data) return null;
    return JSON.parse(data.file_url) as TelemetrySettings;
  } catch (err) {
    console.error('[Supabase DB / documents] Error fetching telemetry:', err);
    return null;
  }
}

export async function saveTelemetryInSupabase(
  telemetry: TelemetrySettings
): Promise<{ success: boolean; data?: TelemetrySettings; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }
  try {
    const { error } = await supabase.from('documents').upsert({
      id: 'telemetry_settings',
      title: telemetry.title || 'Real-Time Union Telemetry',
      category: 'Telemetry',
      file_url: JSON.stringify(telemetry),
      file_number: telemetry.academicSession || 'Academic Session 2026–27',
      date: telemetry.hintText || 'Click any card to explore section',
      status: 'active',
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error('[Supabase DB / documents] Save telemetry failed:', error.message);
      return { success: false, message: error.message };
    }
    return { success: true, data: telemetry };
  } catch (err: any) {
    console.error('[Supabase DB / documents] Unexpected error saving telemetry:', err);
    return { success: false, message: err?.message || 'Failed to save telemetry' };
  }
}

/* =========================================================================
   SOCIAL MEDIA HANDLES CRUD (Table: socialmedia or social_media)
========================================================================= */

export async function fetchSocialLinksFromSupabase(): Promise<SocialLink[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    let { data, error } = await supabase
      .from('socialmedia')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      // Try alias table 'social_media'
      const fallback = await supabase
        .from('social_media')
        .select('*')
        .order('display_order', { ascending: true });
      data = fallback.data;
      error = fallback.error;
    }

    if (error || !data || data.length === 0) return [];

    return data.map((item: any) => ({
      id: item.id,
      platform: item.platform,
      url: item.url,
      icon: (item.icon || 'globe').toLowerCase(),
      isActive: item.is_active !== false,
      displayOrder: item.display_order ?? 0,
    }));
  } catch (err) {
    console.warn('[Supabase DB / socialmedia] fetchSocialLinks error:', err);
    return [];
  }
}

export async function saveSocialLinkInSupabase(
  link: SocialLink | Omit<SocialLink, 'id'>,
  id?: string
): Promise<{ success: boolean; data?: SocialLink; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const linkId = id || ('id' in link && link.id ? link.id : `soc_${Date.now()}`);
    const row = {
      id: linkId,
      platform: link.platform,
      url: link.url,
      icon: (link.icon || 'globe').toLowerCase(),
      is_active: link.isActive !== false,
      display_order: link.displayOrder ?? 0,
      updated_at: new Date().toISOString(),
    };

    let { error } = await supabase.from('socialmedia').upsert(row);
    if (error) {
      const fallback = await supabase.from('social_media').upsert(row);
      error = fallback.error;
    }

    if (error) {
      console.error('[Supabase DB / socialmedia] Save social link failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: linkId,
        platform: link.platform,
        url: link.url,
        icon: (link.icon || 'globe').toLowerCase(),
        isActive: link.isActive !== false,
        displayOrder: link.displayOrder ?? 0,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / socialmedia] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save social link' };
  }
}

export async function deleteSocialLinkInSupabase(
  id: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    let { error } = await supabase.from('socialmedia').delete().eq('id', id);
    if (error) {
      const fallback = await supabase.from('social_media').delete().eq('id', id);
      error = fallback.error;
    }

    if (error) {
      console.error('[Supabase DB / socialmedia] Delete social link failed:', error.message);
      return { success: false, message: error.message };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / socialmedia] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete social link' };
  }
}

/* =========================================================================
   DYNAMIC BANNERS CRUD & SQL SCHEMA (Table: public.banners)
========================================================================= */

export const BANNERS_SQL_SCHEMA = `-- =========================================================
-- ANJUMAN-E-HUDA: Supabase BANNERS Table
-- Run this in Supabase SQL Editor or Table Editor
-- =========================================================

-- 1. Create Banners table in Supabase
CREATE TABLE IF NOT EXISTS public.banners (
    id TEXT PRIMARY KEY,
    title TEXT,
    image_url TEXT NOT NULL,
    image_url_2 TEXT,
    title_2 TEXT,
    orientation TEXT NOT NULL CHECK (orientation IN ('landscape', 'portrait')),
    link_url TEXT,
    link_url_2 TEXT,
    display_order INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    file_size_kb NUMERIC,
    file_size_kb_2 NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Upgrade existing table if columns don't exist yet:
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS image_url_2 TEXT;
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS title_2 TEXT;
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS link_url_2 TEXT;
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS file_size_kb_2 NUMERIC;

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;

-- 4. Create Public Read Policy (safe to re-run)
DROP POLICY IF EXISTS "Public Read Access for Banners" ON public.banners;
CREATE POLICY "Public Read Access for Banners"
ON public.banners FOR SELECT USING (true);

-- 5. Create Full Access Policy for Admin Operations (safe to re-run)
DROP POLICY IF EXISTS "Allow All Operations on Banners" ON public.banners;
CREATE POLICY "Allow All Operations on Banners"
ON public.banners FOR ALL USING (true) WITH CHECK (true);
`;

export async function fetchBannersFromSupabase(): Promise<Banner[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from('banners')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      console.warn('[Supabase DB / banners] Fetch failed:', error.message);
      return [];
    }

    return (data || []).map((b: any) => ({
      id: b.id,
      title: b.title || '',
      imageUrl: b.image_url || b.imageUrl,
      imageUrl2: b.image_url_2 || b.image_url2 || b.imageUrl2 || undefined,
      title2: b.title_2 || b.title2 || undefined,
      orientation: (b.orientation === 'portrait' ? 'portrait' : 'landscape') as BannerOrientation,
      linkUrl: b.link_url || b.linkUrl || '',
      linkUrl2: b.link_url_2 || b.link_url2 || b.linkUrl2 || undefined,
      displayOrder: typeof b.display_order === 'number' ? b.display_order : 1,
      isActive: b.is_active !== undefined ? b.is_active : true,
      createdAt: b.created_at || b.createdAt || new Date().toISOString(),
      fileSizeKb: b.file_size_kb,
      fileSizeKb2: b.file_size_kb_2 || b.file_size_kb2 || undefined,
    }));
  } catch (err: any) {
    console.error('[Supabase DB / banners] Unexpected fetch error:', err);
    return [];
  }
}

export async function saveBannerInSupabase(
  banner: Banner
): Promise<{ success: boolean; data?: Banner; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const bannerPayload: any = {
      id: banner.id,
      title: banner.title || '',
      image_url: banner.imageUrl,
      image_url_2: banner.imageUrl2 || null,
      title_2: banner.title2 || null,
      orientation: banner.orientation,
      link_url: banner.linkUrl || null,
      link_url_2: banner.linkUrl2 || null,
      display_order: typeof banner.displayOrder === 'number' ? banner.displayOrder : 1,
      is_active: banner.isActive !== false,
      file_size_kb: banner.fileSizeKb || null,
      file_size_kb_2: banner.fileSizeKb2 || null,
      created_at: banner.createdAt || new Date().toISOString(),
    };

    let { data, error } = await supabase
      .from('banners')
      .upsert(bannerPayload)
      .select()
      .single();

    if (error && error.message && (error.message.includes('image_url_2') || error.message.includes('column'))) {
      // Graceful fallback if user has not yet executed the ALTER TABLE statement in Supabase
      const fallbackPayload = {
        id: banner.id,
        title: banner.title || '',
        image_url: banner.imageUrl,
        orientation: banner.orientation,
        link_url: banner.linkUrl || null,
        display_order: typeof banner.displayOrder === 'number' ? banner.displayOrder : 1,
        is_active: banner.isActive !== false,
        file_size_kb: banner.fileSizeKb || null,
        created_at: banner.createdAt || new Date().toISOString(),
      };
      const fallbackRes = await supabase.from('banners').upsert(fallbackPayload).select().single();
      data = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error) {
      console.error('[Supabase DB / banners] Upsert failed:', error.message);
      return { success: false, message: error.message };
    }

    return {
      success: true,
      data: {
        id: data.id,
        title: data.title || '',
        imageUrl: data.image_url,
        imageUrl2: data.image_url_2 || banner.imageUrl2 || undefined,
        title2: data.title_2 || banner.title2 || undefined,
        orientation: data.orientation,
        linkUrl: data.link_url || '',
        linkUrl2: data.link_url_2 || banner.linkUrl2 || undefined,
        displayOrder: data.display_order,
        isActive: data.is_active,
        createdAt: data.created_at,
        fileSizeKb: data.file_size_kb,
        fileSizeKb2: data.file_size_kb_2 || banner.fileSizeKb2 || undefined,
      },
    };
  } catch (err: any) {
    console.error('[Supabase DB / banners] Unexpected save error:', err);
    return { success: false, message: err?.message || 'Failed to save banner' };
  }
}

export async function deleteBannerInSupabase(
  id: string,
  imageUrl?: string
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase.from('banners').delete().eq('id', id);
    if (error) {
      console.error('[Supabase DB / banners] Delete failed:', error.message);
      return { success: false, message: error.message };
    }

    if (imageUrl && imageUrl.includes('/storage/v1/object/public/')) {
      try {
        await deleteFromSupabaseStorage(imageUrl, 'gallery');
      } catch (storageErr) {
        console.warn('[Supabase DB / banners] Storage deletion warning:', storageErr);
      }
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / banners] Unexpected delete error:', err);
    return { success: false, message: err?.message || 'Failed to delete banner' };
  }
}

export async function toggleBannerStatusInSupabase(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; message?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { success: false, message: 'Supabase is not configured' };
  }

  try {
    const { error } = await supabase
      .from('banners')
      .update({ is_active: isActive })
      .eq('id', id);

    if (error) {
      console.error('[Supabase DB / banners] Status update failed:', error.message);
      return { success: false, message: error.message };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase DB / banners] Unexpected update error:', err);
    return { success: false, message: err?.message || 'Failed to update banner status' };
  }
}
