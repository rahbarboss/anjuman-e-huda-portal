import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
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
  AchievementsData,
  HomepageContent,
  CAUData,
  RankingData,
  ContactSettings,
  StudentInquiry,
  PillarItem,
  TelemetrySettings,
  SocialLink,
  Banner,
  BannerOrientation,
} from '../types';
import { initialDatabase, defaultTelemetrySettings, defaultCoreCommitteeWing, defaultBanners } from '../defaultData';
import { isSupabaseConfigured, initSupabaseFromRuntimeConfig } from '../lib/supabase';
import { optimizeImageBeforeUpload } from '../utils/imageOptimizer';
import { normalizeSocialUrl } from '../components/SocialMediaIcons';
import {
  fetchContentFromSupabase,
  uploadToSupabaseStorage,
  deleteFromSupabaseStorage,
  saveHomepageInSupabase,
  updateContactSettingsInSupabase,
  saveLeaderInSupabase,
  deleteLeaderInSupabase,
  saveCoreCommitteePosterInSupabase,
  deleteCoreCommitteePosterInSupabase,
  saveProgramInSupabase,
  deleteProgramInSupabase,
  saveAnnouncementInSupabase,
  deleteAnnouncementInSupabase,
  saveHighlightInSupabase,
  deleteHighlightInSupabase,
  saveWingInSupabase,
  deleteWingInSupabase,
  saveWingProgramInSupabase,
  saveWingProgramsBulkInSupabase,
  deleteWingProgramInSupabase,
  saveNIICSInChargeInSupabase,
  deleteNIICSInChargeInSupabase,
  saveCAUResolutionInSupabase,
  deleteCAUResolutionInSupabase,
  addInquiryInSupabase,
  updateInquiryStatusInSupabase,
  deleteInquiryInSupabase,
  savePillarInSupabase,
  deletePillarInSupabase,
  saveTelemetryInSupabase,
  saveSocialLinkInSupabase,
  deleteSocialLinkInSupabase,
  saveBannerInSupabase,
  deleteBannerInSupabase,
  toggleBannerStatusInSupabase,
  seedSupabaseDatabase,
  StorageBucket,
} from '../services/supabaseService';

interface DataContextType {
  database: AppDatabase;
  loading: boolean;
  error: string | null;
  getLastError: () => string | null;
  clearError: () => void;
  refreshData: () => Promise<void>;
  updateHomepage: (data: Partial<HomepageContent>) => Promise<boolean>;
  addPillar: (pillar: Omit<PillarItem, 'id'>) => Promise<boolean>;
  updatePillar: (id: string, pillar: Partial<PillarItem>) => Promise<boolean>;
  deletePillar: (id: string) => Promise<boolean>;
  addLeader: (leader: Omit<Leader, 'id'>) => Promise<boolean>;
  updateLeader: (id: string, leader: Partial<Leader>) => Promise<boolean>;
  deleteLeader: (id: string) => Promise<boolean>;
  saveCoreCommitteePoster: (poster: CoreCommitteePoster | Omit<CoreCommitteePoster, 'id'>, id?: string) => Promise<boolean>;
  deleteCoreCommitteePoster: (id: string, posterUrl?: string) => Promise<boolean>;
  addNIICSInCharge: (item: Omit<NIICSInCharge, 'id'>) => Promise<boolean>;
  updateNIICSInCharge: (id: string, item: Partial<NIICSInCharge>) => Promise<boolean>;
  deleteNIICSInCharge: (id: string) => Promise<boolean>;
  addProgram: (program: Omit<Program, 'id'>) => Promise<boolean>;
  updateProgram: (id: string, program: Partial<Program>) => Promise<boolean>;
  deleteProgram: (id: string) => Promise<boolean>;
  addHighlight: (highlight: Omit<HighlightItem, 'id'>) => Promise<boolean>;
  updateHighlight: (id: string, highlight: Partial<HighlightItem>) => Promise<boolean>;
  deleteHighlight: (id: string) => Promise<boolean>;
  addWing: (wing: Omit<Wing, 'id'>) => Promise<boolean>;
  updateWing: (id: string, wing: Partial<Wing>) => Promise<boolean>;
  deleteWing: (id: string) => Promise<boolean>;
  addWingProgram: (program: Omit<WingProgram, 'id'>) => Promise<boolean>;
  addWingProgramsBulk: (
    programs: Array<Omit<WingProgram, 'id'>>
  ) => Promise<{ success: boolean; savedCount: number; message?: string }>;
  updateWingProgram: (id: string, program: Partial<WingProgram>) => Promise<boolean>;
  deleteWingProgram: (id: string) => Promise<boolean>;
  addAnnouncement: (announcement: Omit<Announcement, 'id'>) => Promise<boolean>;
  updateAnnouncement: (id: string, announcement: Partial<Announcement>) => Promise<boolean>;
  deleteAnnouncement: (id: string) => Promise<boolean>;
  updateAchievements: (achievements: Partial<AchievementsData>) => Promise<boolean>;
  updateCAU: (cau: Partial<CAUData>) => Promise<boolean>;
  addCAUResolution: (res: Omit<CAUData['latestResolutions'][0], 'id'>) => Promise<boolean>;
  updateCAUResolution: (id: string, res: Partial<CAUData['latestResolutions'][0]>) => Promise<boolean>;
  deleteCAUResolution: (id: string) => Promise<boolean>;
  updateRankings: (rankings: Partial<RankingData>) => Promise<boolean>;
  addTopWing: (wing: RankingData['topWings'][0]) => Promise<boolean>;
  updateTopWing: (wingName: string, wing: Partial<RankingData['topWings'][0]>) => Promise<boolean>;
  deleteTopWing: (wingName: string) => Promise<boolean>;
  addTopParticipant: (p: RankingData['topParticipants'][0]) => Promise<boolean>;
  updateTopParticipant: (name: string, p: Partial<RankingData['topParticipants'][0]>) => Promise<boolean>;
  deleteTopParticipant: (name: string) => Promise<boolean>;
  updateContactSettings: (settings: Partial<ContactSettings>) => Promise<boolean>;
  addInquiry: (inq: Omit<StudentInquiry, 'id' | 'createdAt' | 'status'>) => Promise<boolean>;
  deleteInquiry: (id: string) => Promise<boolean>;
  updateInquiryStatus: (id: string, status: StudentInquiry['status']) => Promise<boolean>;
  uploadMedia: (
    file: File,
    bucket?: StorageBucket,
    options?: { skipOptimization?: boolean }
  ) => Promise<{
    success: boolean;
    url?: string;
    message?: string;
    storage?: 'supabase' | 'local' | 'base64';
    supabaseError?: string;
  }>;
  updateTelemetry: (telemetry: Partial<TelemetrySettings>) => Promise<boolean>;
  addSocialLink: (link: Omit<SocialLink, 'id'>) => Promise<boolean>;
  updateSocialLink: (id: string, link: Partial<SocialLink>) => Promise<boolean>;
  deleteSocialLink: (id: string) => Promise<boolean>;
  addBanner: (banner: Omit<Banner, 'id' | 'createdAt'>) => Promise<boolean>;
  updateBanner: (id: string, banner: Partial<Banner>) => Promise<boolean>;
  deleteBanner: (id: string, imageUrl?: string) => Promise<boolean>;
  toggleBannerActive: (id: string) => Promise<boolean>;
  resetToDefaultSeed: () => Promise<boolean>;
}

const DataContext = createContext<DataContextType | null>(null);

const CACHE_KEY = 'anjuman_database_cache_v5';
const LEGACY_CACHE_KEYS = [
  'anjuman_database_cache_v1',
  'anjuman_database_cache_v2',
  'anjuman_database_cache_v3',
  'anjuman_database_cache_v4',
];

const sanitizeWings = (wings: Wing[] = []): Wing[] => {
  if (!Array.isArray(wings)) return [];
  return wings.filter(
    (w) =>
      w &&
      w.id !== 'wing-iic' &&
      !(w.name && w.name.includes('Islamic Information Centre')) &&
      !(w.id?.startsWith('wing-') && w.id !== 'core-committee' && !w.id.startsWith('wing_'))
  );
};

const safeArray = <T,>(arr: any, fallback: T[] = []): T[] => {
  if (!Array.isArray(arr)) return fallback;
  return arr.filter((item) => item && typeof item === 'object');
};

const normalizeDatabase = (raw: any): AppDatabase => {
  return {
    ...initialDatabase,
    ...raw,
    homepage: {
      ...initialDatabase.homepage,
      ...(raw?.homepage && typeof raw.homepage === 'object' ? raw.homepage : {}),
    },
    announcements: safeArray(raw?.announcements, []),
    leaders: safeArray(raw?.leaders, []),
    programs: safeArray(raw?.programs, []),
    highlights: safeArray(raw?.highlights, []),
    wings: sanitizeWings(safeArray(raw?.wings, [])),
    niicsInCharge: safeArray(raw?.niicsInCharge, []),
    coreCommitteePosters: safeArray(raw?.coreCommitteePosters, []),
    wingPrograms: safeArray(raw?.wingPrograms, []),
    inquiries: safeArray(raw?.inquiries, []),
    pillars: Array.isArray(raw?.pillars) ? safeArray(raw.pillars, []) : (initialDatabase.pillars || []),
    socialLinks: Array.isArray(raw?.socialLinks) ? safeArray(raw.socialLinks, []) : (initialDatabase.socialLinks || []),
    banners: raw?.banners === undefined ? defaultBanners : safeArray(raw.banners, []),
    telemetry: raw?.telemetry && typeof raw.telemetry === 'object' ? raw.telemetry : (initialDatabase.telemetry || defaultTelemetrySettings),
    contactSettings: {
      ...initialDatabase.contactSettings,
      ...(raw?.contactSettings && typeof raw.contactSettings === 'object' ? raw.contactSettings : {}),
    },
  };
};

const getInitialDatabase = (): AppDatabase => {
  if (typeof window !== 'undefined') {
    try {
      for (const oldKey of LEGACY_CACHE_KEYS) {
        localStorage.removeItem(oldKey);
      }
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object' && parsed.homepage && Array.isArray(parsed.programs)) {
          return normalizeDatabase(parsed);
        }
      }
    } catch {}
  }
  return initialDatabase;
};

const saveToLocalCache = (data: AppDatabase) => {
  if (typeof window !== 'undefined') {
    try {
      const cleanData = {
        ...data,
        wings: sanitizeWings(data.wings),
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(cleanData));
    } catch {}
  }
};

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [database, _setDatabase] = useState<AppDatabase>(getInitialDatabase);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const lastErrorRef = useRef<string | null>(null);

  const recordError = (msg: string | null) => {
    lastErrorRef.current = msg;
    setError(msg);
  };

  const clearError = () => {
    lastErrorRef.current = null;
    setError(null);
  };

  const getLastError = () => lastErrorRef.current;

  // Automatically synchronize every database state mutation directly to localStorage
  const setDatabase: React.Dispatch<React.SetStateAction<AppDatabase>> = (action) => {
    _setDatabase((prev) => {
      const next = typeof action === 'function' ? (action as any)(prev) : action;
      saveToLocalCache(next);
      return next;
    });
  };

  const applyDatabaseUpdate = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDatabase(updater);
  };

  const lastCloudFetchRef = useRef<number>(0);
  const fetchInFlightRef = useRef<boolean>(false);

  const fetchContent = async (opts?: { background?: boolean }) => {
    if (fetchInFlightRef.current) return;
    fetchInFlightRef.current = true;

    try {
      // Ensure runtime Supabase credentials (from server env via /api/public-config) are loaded
      if (!isSupabaseConfigured) {
        await initSupabaseFromRuntimeConfig();
      }

      // 1. Fetch local /api/content as fallback (never overwrite authoritative cloud data)
      const localTask = fetch('/api/content', { cache: 'no-store' })
        .then(async (res) => {
          if (!res.ok) return null;
          const localData = await res.json();
          if (localData && localData.homepage) {
            return normalizeDatabase(localData);
          }
          return null;
        })
        .catch((localErr) => {
          console.warn('[DataContext] Local API fetch notice:', localErr);
          return null;
        });

      // 2. Authoritative Cloud Sync: always await Supabase (generous 15s cap)
      const cloudTask = isSupabaseConfigured
        ? Promise.race([
            fetchContentFromSupabase(),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 15000)),
          ]).catch((cloudErr) => {
            console.warn('[DataContext] Supabase sync notice:', cloudErr);
            return null;
          })
        : Promise.resolve(null);

      const [localData, cloudData] = await Promise.all([localTask, cloudTask]);

      if (cloudData && cloudData.homepage) {
        lastCloudFetchRef.current = Date.now();
        const normalizedCloud = normalizeDatabase(cloudData);
        setDatabase(normalizedCloud);
        saveToLocalCache(normalizedCloud);
        // Sync cloud data back to local server so db.json stays fresh on disk
        fetch('/api/content', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(normalizedCloud),
        }).catch(() => {});
      } else if (localData && (!opts?.background || !isSupabaseConfigured)) {
        setDatabase(localData);
        saveToLocalCache(localData);
      }
    } catch (err: any) {
      console.warn('[DataContext] Content fetch error:', err?.message || err);
    } finally {
      fetchInFlightRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContent();

    // Auto-refresh when returning to the tab so remote admin edits/deletes appear immediately
    const MIN_REFRESH_INTERVAL_MS = 15000;
    const handleFocusRefresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (Date.now() - lastCloudFetchRef.current < MIN_REFRESH_INTERVAL_MS) return;
      fetchContent({ background: true });
    };

    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, []);

  /* =========================================================================
     HOMEPAGE & SETTINGS
  ========================================================================= */

  const updateHomepage = async (data: Partial<HomepageContent>): Promise<boolean> => {
    setDatabase((prev) => {
      const next = { ...prev, homepage: { ...prev.homepage, ...data } };
      saveToLocalCache(next);
      return next;
    });

    // Always persist to local server disk (data/db.json)
    try {
      fetch('/api/homepage', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).catch(() => {});
    } catch {}

    if (isSupabaseConfigured) {
      await saveHomepageInSupabase(data);
    }
    return true;
  };

  /* =========================================================================
     FOUNDATIONAL PILLARS CRUD
  ========================================================================= */

  const addPillar = async (pillar: Omit<PillarItem, 'id'>): Promise<boolean> => {
    const rawId = `p_${Date.now()}`;
    const newPillar: PillarItem = {
      ...pillar,
      id: rawId,
    };

    if (isSupabaseConfigured) {
      const res = await savePillarInSupabase(newPillar);
      if (res.success && res.data) {
        setDatabase((prev) => ({
          ...prev,
          pillars: [...(prev.pillars || []), res.data!],
        }));
        return true;
      }
      return false;
    }

    try {
      await fetch('/api/pillars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPillar),
      });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      pillars: [...(prev.pillars || []), newPillar],
    }));
    return true;
  };

  const updatePillar = async (id: string, pillar: Partial<PillarItem>): Promise<boolean> => {
    const existing = (database.pillars || []).find((p) => p.id === id);
    if (!existing) return false;
    const updated: PillarItem = { ...existing, ...pillar, id };

    if (isSupabaseConfigured) {
      const res = await savePillarInSupabase(updated, id);
      if (res.success) {
        setDatabase((prev) => ({
          ...prev,
          pillars: (prev.pillars || []).map((p) => (p.id === id ? updated : p)),
        }));
        return true;
      }
      return false;
    }

    try {
      await fetch(`/api/pillars/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pillar),
      });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      pillars: (prev.pillars || []).map((p) => (p.id === id ? updated : p)),
    }));
    return true;
  };

  const deletePillar = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      try {
        await deletePillarInSupabase(id);
      } catch (e) {
        console.error('Supabase delete pillar error:', e);
      }
    }

    try {
      await fetch(`/api/pillars/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      pillars: (prev.pillars || []).filter((p) => p.id !== id),
    }));
    return true;
  };

  const updateContactSettings = async (settings: Partial<ContactSettings>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const ok = await updateContactSettingsInSupabase(settings);
      if (!ok) return false;
      setDatabase((prev) => ({
        ...prev,
        contactSettings: {
          campusAddress: prev.contactSettings?.campusAddress || initialDatabase.contactSettings!.campusAddress,
          officialEmail: prev.contactSettings?.officialEmail || initialDatabase.contactSettings!.officialEmail,
          helplinePhone: prev.contactSettings?.helplinePhone || initialDatabase.contactSettings!.helplinePhone,
          secondaryPhone: prev.contactSettings?.secondaryPhone || initialDatabase.contactSettings!.secondaryPhone,
          officeHours: prev.contactSettings?.officeHours || initialDatabase.contactSettings!.officeHours,
          emergencyDesk: prev.contactSettings?.emergencyDesk || initialDatabase.contactSettings!.emergencyDesk,
          ...settings,
        },
      }));
      return true;
    }

    try {
      await fetch('/api/contact-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      contactSettings: {
        campusAddress: prev.contactSettings?.campusAddress || initialDatabase.contactSettings!.campusAddress,
        officialEmail: prev.contactSettings?.officialEmail || initialDatabase.contactSettings!.officialEmail,
        helplinePhone: prev.contactSettings?.helplinePhone || initialDatabase.contactSettings!.helplinePhone,
        secondaryPhone: prev.contactSettings?.secondaryPhone || initialDatabase.contactSettings!.secondaryPhone,
        officeHours: prev.contactSettings?.officeHours || initialDatabase.contactSettings!.officeHours,
        emergencyDesk: prev.contactSettings?.emergencyDesk || initialDatabase.contactSettings!.emergencyDesk,
        ...settings,
      },
    }));
    return true;
  };

  /* =========================================================================
     LEADERS / MEMBERS
  ========================================================================= */

  const addLeader = async (leader: Omit<Leader, 'id'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await saveLeaderInSupabase(leader);
      if (res.success && res.data) {
        clearError();
        try {
          await fetch('/api/leaders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
        } catch (err) {
          console.warn('[DataContext] Local leader sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          leaders: [res.data!, ...prev.leaders.filter((l) => l.id !== res.data!.id)],
        }));
        return true;
      }
      recordError(res.message || 'Failed to save leader to Supabase.');
      return false;
    }

    try {
      const res = await fetch('/api/leaders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leader),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.leaders) {
          clearError();
          setDatabase((prev) => ({ ...prev, leaders: json.leaders }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    const newLdr: Leader = { ...leader, id: `ldr-${Date.now()}` };
    setDatabase((prev) => ({ ...prev, leaders: [newLdr, ...prev.leaders] }));
    return true;
  };

  const updateLeader = async (id: string, leader: Partial<Leader>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.leaders.find((l) => l.id === id);
      const merged = existing ? { ...existing, ...leader } : (leader as Leader);
      const res = await saveLeaderInSupabase(merged, id);
      if (res.success && res.data) {
        clearError();
        try {
          const putRes = await fetch(`/api/leaders/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
          if (putRes.status === 404) {
            await fetch('/api/leaders', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(res.data),
            });
          }
        } catch (err) {
          console.warn('[DataContext] Local leader update sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          leaders: prev.leaders.map((l) => (l.id === id ? res.data! : l)),
        }));
        return true;
      }
      recordError(res.message || 'Failed to update leader in Supabase.');
      return false;
    }

    try {
      const res = await fetch(`/api/leaders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leader),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.leaders) {
          setDatabase((prev) => ({ ...prev, leaders: json.leaders }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      leaders: prev.leaders.map((l) => (l.id === id ? { ...l, ...leader } : l)),
    }));
    return true;
  };

  const deleteLeader = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      try {
        const existing = database.leaders.find((l) => l.id === id);
        await deleteLeaderInSupabase(id, existing?.photo);
      } catch (e) {
        console.error('Supabase delete leader error:', e);
      }
    }

    try {
      await fetch(`/api/leaders/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      leaders: prev.leaders.filter((l) => l.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     CORE COMMITTEE POSTERS (Year-wise A4 Rosters)
  ========================================================================= */

  const saveCoreCommitteePoster = async (
    poster: CoreCommitteePoster | Omit<CoreCommitteePoster, 'id'>,
    id?: string
  ): Promise<boolean> => {
    let savedPoster: CoreCommitteePoster | null = null;
    if (isSupabaseConfigured) {
      try {
        const res = await saveCoreCommitteePosterInSupabase(poster, id);
        if (res.success && res.data) {
          clearError();
          savedPoster = res.data;
        } else {
          recordError(res.message || 'Failed to save Core Committee poster to Supabase.');
          return false;
        }
      } catch (e: any) {
        recordError(e?.message || 'Failed to save Core Committee poster to Supabase.');
        return false;
      }
    }

    const posterId = id || ('id' in poster && poster.id ? poster.id : `ccp-${Date.now()}`);
    const finalPoster: CoreCommitteePoster = savedPoster || {
      ...poster,
      id: posterId,
      uploadedAt: new Date().toISOString(),
    };

    // Save to local backend server
    try {
      await fetch('/api/core-committee-posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalPoster),
      });
    } catch (e) {
      console.warn('[DataContext] Failed to save poster to local server:', e);
    }

    applyDatabaseUpdate((prev) => {
      const currentPosters = prev.coreCommitteePosters || [];
      const exists = currentPosters.some((p) => p.id === posterId || (finalPoster.tenure && p.tenure === finalPoster.tenure));
      const updatedPosters = exists
        ? currentPosters.map((p) => (p.id === posterId || (finalPoster.tenure && p.tenure === finalPoster.tenure) ? finalPoster : p))
        : [finalPoster, ...currentPosters];
      return { ...prev, coreCommitteePosters: updatedPosters };
    });
    return true;
  };

  const deleteCoreCommitteePoster = async (id: string, posterUrl?: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await deleteCoreCommitteePosterInSupabase(id, posterUrl);
      if (!res.success) {
        const msg: string = res.message || 'Failed to delete Core Committee poster from Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    // Delete from local backend server
    try {
      await fetch(`/api/core-committee-posters/${id}`, { method: 'DELETE' });
    } catch (e) {
      console.warn('[DataContext] Failed to delete poster from local server:', e);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      coreCommitteePosters: (prev.coreCommitteePosters || []).filter((p) => p.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     PROGRAMS / EVENTS
  ========================================================================= */

  const addProgram = async (program: Omit<Program, 'id'>): Promise<boolean> => {
    let savedProg: Program | null = null;
    if (isSupabaseConfigured) {
      const res = await saveProgramInSupabase(program);
      if (!res.success || !res.data) {
        const msg: string = res.message || 'Failed to save program to Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      savedProg = res.data;
    }

    const payload = savedProg || { ...program, id: `prg-${Date.now()}` };

    try {
      const res = await fetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok && !savedProg) {
        const json = await res.json();
        if (json.programs) {
          applyDatabaseUpdate((prev) => ({ ...prev, programs: json.programs }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }

    applyDatabaseUpdate((prev) => ({ ...prev, programs: [payload, ...prev.programs] }));
    return true;
  };

  const updateProgram = async (id: string, program: Partial<Program>): Promise<boolean> => {
    let updatedProg: Program | null = null;
    if (isSupabaseConfigured) {
      const existing = database.programs.find((p) => p.id === id);
      const merged = existing ? { ...existing, ...program } : (program as Program);
      const res = await saveProgramInSupabase(merged, id);
      if (!res.success) {
        const msg: string = res.message || 'Failed to update program in Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      updatedProg = res.data || merged;
    }

    try {
      const res = await fetch(`/api/programs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedProg || program),
      });
      if (res.ok && !updatedProg) {
        const json = await res.json();
        if (json.programs) {
          applyDatabaseUpdate((prev) => ({ ...prev, programs: json.programs }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      programs: prev.programs.map((p) => (p.id === id ? (updatedProg || { ...p, ...program }) : p)),
    }));
    return true;
  };

  const deleteProgram = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.programs.find((p) => p.id === id);
      const res = await deleteProgramInSupabase(id, existing?.banner);
      if (!res.success) {
        const msg: string = res.message || 'Failed to delete program from Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/programs/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      programs: prev.programs.filter((p) => p.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     ANNOUNCEMENTS / NOTICES
  ========================================================================= */

  const addAnnouncement = async (announcement: Omit<Announcement, 'id'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await saveAnnouncementInSupabase(announcement);
      if (!res.success || !res.data) {
        const msg: string = res.message || 'Failed to save announcement to Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      try {
        await fetch('/api/announcements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(res.data),
        });
      } catch {}
      setDatabase((prev) => ({ ...prev, announcements: [res.data!, ...prev.announcements] }));
      return true;
    }

    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(announcement),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.announcements) {
          setDatabase((prev) => ({ ...prev, announcements: json.announcements }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    const newAnn: Announcement = { ...announcement, id: `ann-${Date.now()}` };
    setDatabase((prev) => ({ ...prev, announcements: [newAnn, ...prev.announcements] }));
    return true;
  };

  const updateAnnouncement = async (id: string, announcement: Partial<Announcement>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.announcements.find((a) => a.id === id);
      const merged = existing ? { ...existing, ...announcement } : (announcement as Announcement);
      const res = await saveAnnouncementInSupabase(merged, id);
      if (!res.success || !res.data) {
        const msg: string = res.message || 'Failed to update announcement in Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      try {
        await fetch(`/api/announcements/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(res.data),
        });
      } catch {}
      setDatabase((prev) => ({
        ...prev,
        announcements: prev.announcements.map((a) => (a.id === id ? res.data! : a)),
      }));
      return true;
    }

    try {
      const res = await fetch(`/api/announcements/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(announcement),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.announcements) {
          setDatabase((prev) => ({ ...prev, announcements: json.announcements }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === id ? { ...a, ...announcement } : a)),
    }));
    return true;
  };

  const deleteAnnouncement = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.announcements.find((a) => a.id === id);
      const res = await deleteAnnouncementInSupabase(id, existing?.fileUrl, existing?.imageUrl);
      if (!res.success) {
        const msg: string = res.message || 'Failed to delete announcement from Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/announcements/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     HIGHLIGHTS / ACTIVITIES
  ========================================================================= */

  const addHighlight = async (highlight: Omit<HighlightItem, 'id'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await saveHighlightInSupabase(highlight);
      if (!res.success || !res.data) {
        const msg: string = res.message || 'Failed to save highlight to Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      try {
        await fetch('/api/highlights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(res.data),
        });
      } catch {}
      setDatabase((prev) => ({ ...prev, highlights: [res.data!, ...prev.highlights] }));
      return true;
    }

    try {
      const res = await fetch('/api/highlights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(highlight),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.highlights) {
          setDatabase((prev) => ({ ...prev, highlights: json.highlights }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    const newHl: HighlightItem = { ...highlight, id: `hl-${Date.now()}` };
    setDatabase((prev) => ({ ...prev, highlights: [newHl, ...prev.highlights] }));
    return true;
  };

  const updateHighlight = async (id: string, highlight: Partial<HighlightItem>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.highlights.find((h) => h.id === id);
      const merged = existing ? { ...existing, ...highlight } : (highlight as HighlightItem);
      const res = await saveHighlightInSupabase(merged, id);
      if (!res.success || !res.data) {
        const msg: string = res.message || 'Failed to update highlight in Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      try {
        await fetch(`/api/highlights/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(res.data),
        });
      } catch {}
      setDatabase((prev) => ({
        ...prev,
        highlights: prev.highlights.map((h) => (h.id === id ? res.data! : h)),
      }));
      return true;
    }

    try {
      const res = await fetch(`/api/highlights/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(highlight),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.highlights) {
          setDatabase((prev) => ({ ...prev, highlights: json.highlights }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      highlights: prev.highlights.map((h) => (h.id === id ? { ...h, ...highlight } : h)),
    }));
    return true;
  };

  const deleteHighlight = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.highlights.find((h) => h.id === id);
      const res = await deleteHighlightInSupabase(id, existing?.imageUrl);
      if (!res.success) {
        const msg: string = res.message || 'Failed to delete highlight from Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/highlights/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      highlights: prev.highlights.filter((h) => h.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     SPECIALIZED WINGS
  ========================================================================= */

  const addWing = async (wing: Omit<Wing, 'id'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await saveWingInSupabase(wing);
      if (res.success && res.data) {
        clearError();
        try {
          await fetch('/api/wings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
        } catch (err) {
          console.warn('[DataContext] Local wing sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          wings: [...prev.wings.filter((w) => w.id !== res.data!.id), res.data!],
        }));
        return true;
      }
      recordError(res.message || 'Failed to create wing in Supabase.');
      return false;
    }

    try {
      const res = await fetch('/api/wings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wing),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.wings) {
          setDatabase((prev) => ({ ...prev, wings: json.wings }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    const newWing: Wing = { ...wing, id: `wng-${Date.now()}` };
    setDatabase((prev) => ({ ...prev, wings: [...prev.wings, newWing] }));
    return true;
  };

  const updateWing = async (id: string, wing: Partial<Wing>): Promise<boolean> => {
    const existing = database.wings.find((w) => w.id === id) || (id === 'core-committee' ? defaultCoreCommitteeWing : undefined);
    const oldChairmanPhoto = existing?.chairman?.photo || existing?.chairmanPhoto || existing?.manager?.photo;
    const oldConvenerPhoto = existing?.convener?.photo || existing?.convenerPhoto;

    const merged = existing ? { ...existing, ...wing } : (wing as Wing);
    let finalWing: Wing = merged;

    if (isSupabaseConfigured) {
      try {
        const res = await saveWingInSupabase(merged, id, oldChairmanPhoto, oldConvenerPhoto);
        if (res.success && res.data) {
          clearError();
          finalWing = res.data;
        } else {
          recordError(res.message || 'Failed to save wing to Supabase.');
          return false;
        }
      } catch (e: any) {
        recordError(e?.message || 'Failed to save wing to Supabase.');
        return false;
      }
    }

    try {
      const res = await fetch(`/api/wings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalWing),
      });
      if (res.status === 404) {
        await fetch('/api/wings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalWing),
        });
      } else if (res.ok) {
        const json = await res.json();
        if (json.wings) {
          setDatabase((prev) => ({ ...prev, wings: json.wings }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => {
      const exists = prev.wings.some((w) => w.id === id);
      return {
        ...prev,
        wings: exists
          ? prev.wings.map((w) => (w.id === id ? finalWing : w))
          : [finalWing, ...prev.wings],
      };
    });
    return true;
  };

  const deleteWing = async (id: string): Promise<boolean> => {
    const existing = database.wings.find((w) => w.id === id);
    if (isSupabaseConfigured) {
      try {
        await deleteWingInSupabase(
          id,
          existing?.chairman?.photo || existing?.chairmanPhoto,
          existing?.convener?.photo || existing?.convenerPhoto
        );
      } catch (e) {
        console.error('Supabase delete wing error:', e);
      }
    }

    try {
      await fetch(`/api/wings/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      wings: prev.wings.filter((w) => w.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     WING PROGRAMS (Conducted Program Archives & Target Classes)
  ========================================================================= */

  const addWingProgram = async (program: Omit<WingProgram, 'id'>): Promise<boolean> => {
    let savedProgram: WingProgram | null = null;

    if (isSupabaseConfigured) {
      const res = await saveWingProgramInSupabase(program);
      if (!res.success || !res.data) {
        const msg = res.message || 'Failed to save program to Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      savedProgram = res.data;
    }

    const payload = savedProgram || {
      ...program,
      id: `wprog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };

    try {
      await fetch('/api/wing-programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.error(err);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      wingPrograms: [payload, ...(prev.wingPrograms || [])],
    }));
    return true;
  };

  const addWingProgramsBulk = async (
    programs: Array<Omit<WingProgram, 'id'>>
  ): Promise<{ success: boolean; savedCount: number; message?: string }> => {
    if (!Array.isArray(programs) || programs.length === 0) {
      return { success: false, savedCount: 0, message: 'No programs to save.' };
    }

    let finalPrograms: WingProgram[] | null = null;
    if (isSupabaseConfigured) {
      const res = await saveWingProgramsBulkInSupabase(programs);
      if (!res.success || !res.data) {
        const msg = res.message || 'Failed to save bulk programs to Supabase.';
        recordError(msg);
        return { success: false, savedCount: 0, message: msg };
      }
      clearError();
      finalPrograms = res.data;
    }

    const baseTs = Date.now();
    const payloads: WingProgram[] =
      finalPrograms ||
      programs.map((p, idx) => ({
        ...p,
        id: `wprog_${baseTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      }));

    try {
      await fetch('/api/wing-programs/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programs: payloads }),
      });
    } catch (err) {
      console.warn('[DataContext] Local bulk wing-programs sync notice:', err);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      wingPrograms: [...payloads, ...(prev.wingPrograms || [])],
    }));
    return { success: true, savedCount: payloads.length };
  };

  const updateWingProgram = async (id: string, program: Partial<WingProgram>): Promise<boolean> => {
    const existing = (database.wingPrograms || []).find((wp) => wp.id === id);
    if (!existing) return false;

    const merged = { ...existing, ...program };
    let finalProgram: WingProgram = merged;

    if (isSupabaseConfigured) {
      try {
        const res = await saveWingProgramInSupabase(merged, id);
        if (res.success && res.data) {
          finalProgram = res.data;
        }
      } catch (e) {
        console.error('Supabase update wing program error:', e);
      }
    }

    try {
      await fetch(`/api/wing-programs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalProgram),
      });
    } catch (err) {
      console.error(err);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      wingPrograms: (prev.wingPrograms || []).map((wp) => (wp.id === id ? finalProgram : wp)),
    }));
    return true;
  };

  const deleteWingProgram = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      try {
        await deleteWingProgramInSupabase(id);
      } catch (e) {
        console.error('Supabase delete wing program error:', e);
      }
    }

    try {
      await fetch(`/api/wing-programs/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      wingPrograms: (prev.wingPrograms || []).filter((wp) => wp.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     NIICS IN-CHARGE
  ========================================================================= */

  const addNIICSInCharge = async (item: Omit<NIICSInCharge, 'id'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await saveNIICSInChargeInSupabase(item);
      if (res.success && res.data) {
        clearError();
        try {
          await fetch('/api/niics-incharge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
        } catch (err) {
          console.warn('[DataContext] Local NIICS sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          niicsInCharge: [...(prev.niicsInCharge || []).filter((n) => n.id !== res.data!.id), res.data!],
        }));
        return true;
      }
      recordError(res.message || 'Failed to save NIICS In-Charge to Supabase.');
      return false;
    }

    try {
      const res = await fetch('/api/niics-incharge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.niicsInCharge) {
          clearError();
          setDatabase((prev) => ({ ...prev, niicsInCharge: json.niicsInCharge }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    const newNiics: NIICSInCharge = { ...item, id: `niics-${Date.now()}` };
    setDatabase((prev) => ({ ...prev, niicsInCharge: [...(prev.niicsInCharge || []), newNiics] }));
    return true;
  };

  const updateNIICSInCharge = async (id: string, item: Partial<NIICSInCharge>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = (database.niicsInCharge || []).find((n) => n.id === id);
      const merged = existing ? { ...existing, ...item } : (item as NIICSInCharge);
      const res = await saveNIICSInChargeInSupabase(merged, id);
      if (res.success && res.data) {
        clearError();
        try {
          const putRes = await fetch(`/api/niics-incharge/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
          if (putRes.status === 404) {
            await fetch('/api/niics-incharge', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(res.data),
            });
          }
        } catch (err) {
          console.warn('[DataContext] Local NIICS update sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          niicsInCharge: (prev.niicsInCharge || []).map((n) => (n.id === id ? res.data! : n)),
        }));
        return true;
      }
      recordError(res.message || 'Failed to update NIICS In-Charge in Supabase.');
      return false;
    }

    try {
      const res = await fetch(`/api/niics-incharge/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.niicsInCharge) {
          clearError();
          setDatabase((prev) => ({ ...prev, niicsInCharge: json.niicsInCharge }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      niicsInCharge: (prev.niicsInCharge || []).map((n) => (n.id === id ? { ...n, ...item } : n)),
    }));
    return true;
  };

  const deleteNIICSInCharge = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      try {
        const existing = (database.niicsInCharge || []).find((n) => n.id === id);
        await deleteNIICSInChargeInSupabase(id, existing?.photo);
      } catch (e) {
        console.error('Supabase delete NIICS in-charge error:', e);
      }
    }

    try {
      await fetch(`/api/niics-incharge/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      niicsInCharge: (prev.niicsInCharge || []).filter((n) => n.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     CAU RESOLUTIONS
  ========================================================================= */

  const updateCAU = async (cau: Partial<CAUData>): Promise<boolean> => {
    setDatabase((prev) => ({
      ...prev,
      cau: { ...prev.cau, ...cau },
    }));
    return true;
  };

  const addCAUResolution = async (res: Omit<CAUData['latestResolutions'][0], 'id'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const r = await saveCAUResolutionInSupabase(res);
      if (r.success && r.data) {
        setDatabase((prev) => ({
          ...prev,
          cau: {
            ...prev.cau,
            latestResolutions: [r.data!, ...prev.cau.latestResolutions],
          },
        }));
        return true;
      }
      return false;
    }

    const newRes = {
      ...res,
      id: `cau-res-${Date.now()}`,
    };
    setDatabase((prev) => ({
      ...prev,
      cau: {
        ...prev.cau,
        latestResolutions: [newRes, ...prev.cau.latestResolutions],
      },
    }));
    return true;
  };

  const updateCAUResolution = async (
    id: string,
    updated: Partial<CAUData['latestResolutions'][0]>
  ): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const existing = database.cau.latestResolutions.find((r) => r.id === id);
      const merged = existing ? { ...existing, ...updated } : (updated as any);
      await saveCAUResolutionInSupabase(merged, id);
    }

    setDatabase((prev) => ({
      ...prev,
      cau: {
        ...prev.cau,
        latestResolutions: prev.cau.latestResolutions.map((r) =>
          r.id === id ? { ...r, ...updated } : r
        ),
      },
    }));
    return true;
  };

  const deleteCAUResolution = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      await deleteCAUResolutionInSupabase(id);
    } else {
      try {
        await fetch(`/api/cau/resolutions/${id}`, { method: 'DELETE' });
      } catch (err) {
        console.error(err);
      }
    }

    setDatabase((prev) => ({
      ...prev,
      cau: {
        ...prev.cau,
        latestResolutions: prev.cau.latestResolutions.filter((r) => r.id !== id),
      },
    }));
    return true;
  };

  /* =========================================================================
     RANKINGS & PARTICIPANTS
  ========================================================================= */

  const updateRankings = async (rankings: Partial<RankingData>): Promise<boolean> => {
    try {
      await fetch('/api/rankings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rankings),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: { ...prev.rankings, ...rankings },
    }));
    return true;
  };

  const addTopWing = async (wing: RankingData['topWings'][0]): Promise<boolean> => {
    const updatedWings = [...database.rankings.topWings, wing].sort((a, b) => a.rank - b.rank);
    try {
      await fetch('/api/rankings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topWings: updatedWings }),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: {
        ...prev.rankings,
        topWings: updatedWings,
      },
    }));
    return true;
  };

  const updateTopWing = async (wingName: string, updated: Partial<RankingData['topWings'][0]>): Promise<boolean> => {
    const updatedWings = database.rankings.topWings.map((w) =>
      w.wingName === wingName ? { ...w, ...updated } : w
    );
    try {
      await fetch('/api/rankings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topWings: updatedWings }),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: {
        ...prev.rankings,
        topWings: updatedWings,
      },
    }));
    return true;
  };

  const deleteTopWing = async (wingName: string): Promise<boolean> => {
    const updatedWings = database.rankings.topWings.filter((w) => w.wingName !== wingName);
    try {
      await fetch('/api/rankings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topWings: updatedWings }),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: {
        ...prev.rankings,
        topWings: updatedWings,
      },
    }));
    return true;
  };

  const addTopParticipant = async (p: RankingData['topParticipants'][0]): Promise<boolean> => {
    const updatedParticipants = [...database.rankings.topParticipants, p].sort((a, b) => a.rank - b.rank);
    try {
      await fetch('/api/rankings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topParticipants: updatedParticipants }),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: {
        ...prev.rankings,
        topParticipants: updatedParticipants,
      },
    }));
    return true;
  };

  const updateTopParticipant = async (
    name: string,
    updated: Partial<RankingData['topParticipants'][0]>
  ): Promise<boolean> => {
    const updatedParticipants = database.rankings.topParticipants.map((p) =>
      p.name === name ? { ...p, ...updated } : p
    );
    try {
      await fetch('/api/rankings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topParticipants: updatedParticipants }),
      });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: {
        ...prev.rankings,
        topParticipants: updatedParticipants,
      },
    }));
    return true;
  };

  const deleteTopParticipant = async (name: string): Promise<boolean> => {
    try {
      await fetch(`/api/rankings/participants/${encodeURIComponent(name)}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      rankings: {
        ...prev.rankings,
        topParticipants: prev.rankings.topParticipants.filter((p) => p.name !== name),
      },
    }));
    return true;
  };

  /* =========================================================================
     INQUIRIES & ACHIEVEMENTS
  ========================================================================= */

  const updateAchievements = async (achievements: Partial<AchievementsData>): Promise<boolean> => {
    try {
      const res = await fetch('/api/achievements', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(achievements),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setDatabase((prev) => ({ ...prev, achievements: json.data }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase((prev) => ({
      ...prev,
      achievements: { ...prev.achievements, ...achievements },
    }));
    return true;
  };

  const updateTelemetry = async (telemetryUpdate: Partial<TelemetrySettings>): Promise<boolean> => {
    const current = database.telemetry || defaultTelemetrySettings;
    const merged: TelemetrySettings = {
      ...current,
      ...telemetryUpdate,
      cards: telemetryUpdate.cards || current.cards,
    };

    if (isSupabaseConfigured) {
      await saveTelemetryInSupabase(merged);
    }

    try {
      await fetch('/api/telemetry', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged),
      });
    } catch (err) {
      // Local server optional fallback
    }

    setDatabase((prev) => {
      const next = {
        ...prev,
        telemetry: merged,
        achievements: {
          ...prev.achievements,
          totalAchievements: merged.cards?.find((c) => c.id === 'stat-achievements')?.value ?? prev.achievements.totalAchievements,
          eventsOrganized: merged.cards?.find((c) => c.id === 'stat-programs')?.value ?? prev.achievements.eventsOrganized,
          activeMembers: merged.cards?.find((c) => c.id === 'stat-scholars')?.value ?? prev.achievements.activeMembers,
        },
      };
      saveToLocalCache(next);
      return next;
    });
    return true;
  };

  const addInquiry = async (inq: Omit<StudentInquiry, 'id' | 'createdAt' | 'status'>): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await addInquiryInSupabase(inq);
      if (res.success && res.data) {
        setDatabase((prev) => ({
          ...prev,
          inquiries: [res.data!, ...(prev.inquiries || [])],
        }));
        return true;
      }
      return false;
    }

    const newInquiry: StudentInquiry = {
      ...inq,
      id: `inq-${Date.now()}`,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      status: 'Pending',
    };
    setDatabase((prev) => ({
      ...prev,
      inquiries: [newInquiry, ...(prev.inquiries || [])],
    }));
    return true;
  };

  const deleteInquiry = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      await deleteInquiryInSupabase(id);
    } else {
      try {
        await fetch(`/api/inquiries/${id}`, { method: 'DELETE' });
      } catch (err) {
        console.error(err);
      }
    }
    setDatabase((prev) => ({
      ...prev,
      inquiries: (prev.inquiries || []).filter((item) => item.id !== id),
    }));
    return true;
  };

  const updateInquiryStatus = async (id: string, status: StudentInquiry['status']): Promise<boolean> => {
    if (isSupabaseConfigured) {
      await updateInquiryStatusInSupabase(id, status);
    }
    setDatabase((prev) => ({
      ...prev,
      inquiries: (prev.inquiries || []).map((item) =>
        item.id === id ? { ...item, status } : item
      ),
    }));
    return true;
  };

  /* =========================================================================
     MEDIA STORAGE UPLOAD (Phase 4 & Phase 5)
  ========================================================================= */

  const uploadMedia = async (
    file: File,
    bucket: StorageBucket = 'gallery',
    options?: { skipOptimization?: boolean }
  ): Promise<{
    success: boolean;
    url?: string;
    message?: string;
    storage?: 'supabase' | 'local' | 'base64';
    supabaseError?: string;
  }> => {
    try {
      let fileToUpload = file;
      // Ensure proper image MIME type if missing or empty
      if (!fileToUpload.type || !fileToUpload.type.startsWith('image/')) {
        const ext = fileToUpload.name.split('.').pop()?.toLowerCase() || '';
        let mime = 'image/jpeg';
        if (ext === 'png') mime = 'image/png';
        else if (ext === 'webp') mime = 'image/webp';
        else if (ext === 'svg') mime = 'image/svg+xml';
        else if (ext === 'gif') mime = 'image/gif';
        else if (ext === 'avif') mime = 'image/avif';
        fileToUpload = new File([fileToUpload], fileToUpload.name, { type: mime });
      }

      // Skip double compression when caller already optimized the image
      if (!options?.skipOptimization) {
        try {
          const opt = await optimizeImageBeforeUpload(fileToUpload);
          fileToUpload = opt.file;
        } catch (optErr) {
          console.warn('[uploadMedia] Optimizer notice:', optErr);
        }
      }

      let supabaseError: string | undefined;

      // 1. Primary User Requirement: Save optimized file to Supabase Storage if configured
      if (isSupabaseConfigured) {
        try {
          const cloudRes = await uploadToSupabaseStorage(fileToUpload, bucket);
          if (cloudRes.success && cloudRes.url) {
            clearError();
            // Also store a local server backup in the background
            try {
              const formData = new FormData();
              formData.append('file', fileToUpload);
              fetch('/api/upload', { method: 'POST', body: formData }).catch(() => {});
            } catch {}
            return { success: true, url: cloudRes.url, storage: 'supabase' };
          }
          supabaseError = cloudRes.message || 'Supabase Storage upload failed.';
          recordError(supabaseError);
          console.warn(`[uploadMedia] Supabase Storage upload notice:`, supabaseError);
        } catch (supabaseErr: any) {
          const msg: string = supabaseErr?.message || 'Supabase Storage upload failed.';
          supabaseError = msg;
          recordError(msg);
          console.warn('[uploadMedia] Supabase Storage error, falling back to local server storage:', supabaseErr);
        }
      }

      // 2. Reliable Server Storage Fallback (Saves directly to public/uploads/ with HEIC auto-conversion)
      try {
        const formData = new FormData();
        formData.append('file', fileToUpload);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.url) {
            return {
              success: true,
              url: data.url,
              storage: 'local',
              ...(supabaseError ? { supabaseError } : {}),
            };
          }
        }
      } catch (serverErr) {
        console.warn('[uploadMedia] Server upload error, attempting fallbacks:', serverErr);
      }

      // 3. Client-side Base64 Data URL fallback so preview NEVER breaks
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            success: true,
            url: reader.result as string,
            storage: 'base64',
            ...(supabaseError ? { supabaseError } : {}),
          });
        };
        reader.onerror = () => {
          resolve({ success: false, message: supabaseError || 'Could not read image file.' });
        };
        reader.readAsDataURL(fileToUpload);
      });
    } catch (err: any) {
      console.error('[UploadMedia Error]:', err);
      recordError(err?.message || 'Upload failed');
      return { success: false, message: err?.message || 'Upload failed' };
    }
  };

  /* =========================================================================
     SOCIAL MEDIA HANDLES
  ========================================================================= */

  const addSocialLink = async (link: Omit<SocialLink, 'id'>): Promise<boolean> => {
    const cleanUrl = normalizeSocialUrl(link.url);
    if (!cleanUrl) {
      recordError('Please enter a valid social media URL.');
      return false;
    }
    const payload = { ...link, url: cleanUrl };

    if (isSupabaseConfigured) {
      const res = await saveSocialLinkInSupabase(payload);
      if (res.success && res.data) {
        clearError();
        try {
          await fetch('/api/social-links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
        } catch (err) {
          console.warn('[DataContext] Local social link sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          socialLinks: [...(prev.socialLinks || []).filter((s) => s.id !== res.data!.id), res.data!],
        }));
        return true;
      }
      recordError(res.message || 'Failed to save social media link to Supabase.');
      return false;
    }

    try {
      const res = await fetch('/api/social-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.socialLinks) {
          clearError();
          setDatabase((prev) => ({ ...prev, socialLinks: json.socialLinks }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }

    const newLink: SocialLink = {
      ...payload,
      id: `soc-${Date.now()}`,
    };
    setDatabase((prev) => ({
      ...prev,
      socialLinks: [...(prev.socialLinks || []), newLink],
    }));
    return true;
  };

  const updateSocialLink = async (id: string, link: Partial<SocialLink>): Promise<boolean> => {
    const existing = (database.socialLinks || []).find((s) => s.id === id);
    const cleanedPatch: Partial<SocialLink> = { ...link };
    if (link.url !== undefined) {
      const cleanUrl = normalizeSocialUrl(link.url);
      if (!cleanUrl) {
        recordError('Please enter a valid social media URL.');
        return false;
      }
      cleanedPatch.url = cleanUrl;
    }
    const merged = existing ? { ...existing, ...cleanedPatch } : (cleanedPatch as SocialLink);

    if (isSupabaseConfigured) {
      const res = await saveSocialLinkInSupabase(merged, id);
      if (res.success && res.data) {
        clearError();
        try {
          const putRes = await fetch(`/api/social-links/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(res.data),
          });
          if (putRes.status === 404) {
            await fetch('/api/social-links', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(res.data),
            });
          }
        } catch (err) {
          console.warn('[DataContext] Local social link update sync warning:', err);
        }
        setDatabase((prev) => ({
          ...prev,
          socialLinks: (prev.socialLinks || []).map((s) => (s.id === id ? res.data! : s)),
        }));
        return true;
      }
      recordError(res.message || 'Failed to update social media link in Supabase.');
      return false;
    }

    try {
      const res = await fetch(`/api/social-links/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged),
      });
      if (res.status === 404) {
        const postRes = await fetch('/api/social-links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...merged, id }),
        });
        if (postRes.ok) {
          const json = await postRes.json();
          if (json.socialLinks) {
            clearError();
            setDatabase((prev) => ({ ...prev, socialLinks: json.socialLinks }));
            return true;
          }
        }
      } else if (res.ok) {
        const json = await res.json();
        if (json.socialLinks) {
          clearError();
          setDatabase((prev) => ({ ...prev, socialLinks: json.socialLinks }));
          return true;
        }
      }
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      socialLinks: (prev.socialLinks || []).map((s) => (s.id === id ? { ...s, ...cleanedPatch } : s)),
    }));
    return true;
  };

  const deleteSocialLink = async (id: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await deleteSocialLinkInSupabase(id);
      if (!res.success) {
        recordError(res.message || 'Failed to delete social media link from Supabase.');
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/social-links/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error(err);
    }

    setDatabase((prev) => ({
      ...prev,
      socialLinks: (prev.socialLinks || []).filter((s) => s.id !== id),
    }));
    return true;
  };

  /* =========================================================================
     DYNAMIC ROTATING BANNERS (5-Second Carousel: Landscape & Portrait)
  ========================================================================= */

  const addBanner = async (banner: Omit<Banner, 'id' | 'createdAt'>): Promise<boolean> => {
    let savedBanner: Banner | null = null;
    const newBanner: Banner = {
      ...banner,
      id: `bnr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
      displayOrder: banner.displayOrder ?? ((database.banners?.length || 0) + 1),
      isActive: banner.isActive !== false,
    };

    if (isSupabaseConfigured) {
      const res = await saveBannerInSupabase(newBanner);
      if (!res.success || !res.data) {
        const msg: string = res.message || 'Failed to save banner to Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
      savedBanner = res.data;
    }

    const finalBanner = savedBanner || newBanner;

    try {
      await fetch('/api/banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalBanner),
      });
    } catch (e) {
      console.warn('[DataContext] Failed to save banner to local server:', e);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      banners: [...(prev.banners || []), finalBanner],
    }));
    return true;
  };

  const updateBanner = async (id: string, banner: Partial<Banner>): Promise<boolean> => {
    const existing = (database.banners || []).find((b) => b.id === id);
    if (!existing) return false;
    const merged: Banner = { ...existing, ...banner };

    if (isSupabaseConfigured) {
      const res = await saveBannerInSupabase(merged);
      if (!res.success) {
        const msg: string = res.message || 'Failed to update banner in Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/banners/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(banner),
      });
    } catch (e) {
      console.warn('[DataContext] Failed to update banner on local server:', e);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      banners: (prev.banners || []).map((b) => (b.id === id ? merged : b)),
    }));
    return true;
  };

  const deleteBanner = async (id: string, imageUrl?: string): Promise<boolean> => {
    if (isSupabaseConfigured) {
      const res = await deleteBannerInSupabase(id, imageUrl);
      if (!res.success) {
        const msg: string = res.message || 'Failed to delete banner from Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/banners/${id}`, { method: 'DELETE' });
    } catch (e) {
      console.warn('[DataContext] Failed to delete banner on local server:', e);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      banners: (prev.banners || []).filter((b) => b.id !== id),
    }));
    return true;
  };

  const toggleBannerActive = async (id: string): Promise<boolean> => {
    const item = (database.banners || []).find((b) => b.id === id);
    if (!item) return false;
    const nextStatus = !item.isActive;

    if (isSupabaseConfigured) {
      const res = await toggleBannerStatusInSupabase(id, nextStatus);
      if (!res.success) {
        const msg: string = res.message || 'Failed to update banner visibility in Supabase.';
        recordError(msg);
        return false;
      }
      clearError();
    }

    try {
      await fetch(`/api/banners/${id}/toggle`, { method: 'PATCH' });
    } catch (e) {
      console.warn('[DataContext] Failed to toggle banner on local server:', e);
    }

    applyDatabaseUpdate((prev) => ({
      ...prev,
      banners: (prev.banners || []).map((b) => (b.id === id ? { ...b, isActive: nextStatus } : b)),
    }));
    return true;
  };

  const resetToDefaultSeed = async (): Promise<boolean> => {
    try {
      if (isSupabaseConfigured) {
        await seedSupabaseDatabase(initialDatabase);
      }
      const res = await fetch('/api/reset-seed', { method: 'POST' });
      if (res.ok) {
        setDatabase(initialDatabase);
        return true;
      }
    } catch (err) {
      console.error(err);
    }
    setDatabase(initialDatabase);
    return true;
  };

  return (
    <DataContext.Provider
      value={{
        database,
        loading,
        error,
        getLastError,
        clearError,
        refreshData: fetchContent,
        updateHomepage,
        addPillar,
        updatePillar,
        deletePillar,
        addLeader,
        updateLeader,
        deleteLeader,
        saveCoreCommitteePoster,
        deleteCoreCommitteePoster,
        addNIICSInCharge,
        updateNIICSInCharge,
        deleteNIICSInCharge,
        addProgram,
        updateProgram,
        deleteProgram,
        addHighlight,
        updateHighlight,
        deleteHighlight,
        addWing,
        updateWing,
        deleteWing,
        addWingProgram,
        addWingProgramsBulk,
        updateWingProgram,
        deleteWingProgram,
        addAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        updateAchievements,
        updateCAU,
        addCAUResolution,
        updateCAUResolution,
        deleteCAUResolution,
        updateRankings,
        addTopWing,
        updateTopWing,
        deleteTopWing,
        addTopParticipant,
        updateTopParticipant,
        deleteTopParticipant,
        updateContactSettings,
        addInquiry,
        deleteInquiry,
        updateInquiryStatus,
        uploadMedia,
        updateTelemetry,
        addSocialLink,
        updateSocialLink,
        deleteSocialLink,
        addBanner,
        updateBanner,
        deleteBanner,
        toggleBannerActive,
        resetToDefaultSeed,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
