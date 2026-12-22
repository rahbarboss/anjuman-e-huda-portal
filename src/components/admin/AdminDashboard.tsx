import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import {
  Leader,
  CoreCommitteePoster,
  NIICSInCharge,
  Program,
  HighlightItem,
  Wing,
  Announcement,
  WingHistoryEntry,
  TopWingStanding,
  TopParticipant,
  ContactSettings,
  StudentInquiry,
  PillarItem,
  TelemetrySettings,
  TelemetryCard,
  SocialLink,
  WingProgram,
} from '../../types';
import { defaultTelemetrySettings, initialDatabase, defaultCoreCommitteeWing } from '../../defaultData';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  CORE_COMMITTEE_POSTERS_SQL_SCHEMA,
  LEADERSHIP_ORDER_SQL_SCHEMA,
  WING_PROGRAMS_SQL_SCHEMA,
} from '../../services/supabaseService';
import { MediaUploadZone } from './MediaUploadZone';
import { BannersManagementTab } from './BannersManagementTab';
import { ReportsManagementTab } from './ReportsManagementTab';
import { BulkProgramsUploadModal, BulkProgramsUploadPanel } from './BulkProgramsUploadModal';
import {
  FileSpreadsheet,
  LayoutDashboard,
  Home,
  Users,
  User,
  UserCheck,
  Layers,
  Sparkles,
  Trophy,
  Bell,
  Image as ImageIcon,
  LogOut,
  ExternalLink,
  Plus,
  Edit2,
  Trash2,
  Save,
  CheckCircle2,
  Calendar,
  MapPin,
  Clock,
  Tag,
  AlertCircle,
  RotateCcw,
  BookOpen,
  Mail,
  FileText,
  CheckCircle,
  Phone,
  MessageSquare,
  Shield,
  Search,
  Crown,
  Building2,
  RefreshCw,
  AlertTriangle,
  Activity,
  ArrowUpRight,
  Share2,
  X,
  Instagram,
  Youtube,
  Facebook,
  Twitter,
  Linkedin,
  MessageCircle,
  Send,
  Globe,
  Copy,
  Maximize2,
  ArrowUp,
  ArrowDown,
  Hash,
  Camera,
} from 'lucide-react';

export type AdminTab =
  | 'overview'
  | 'banners'
  | 'report'
  | 'home'
  | 'telemetry'
  | 'about'
  | 'updates'
  | 'social'
  | 'leadership'
  | 'participants'
  | 'programs'
  | 'rankings'
  | 'contact'
  | 'media';

export const AdminDashboard: React.FC = () => {
  const { adminUser, hasSupabaseSession, logout, setActiveView } = useAuth();
  const {
    database,
    getLastError,
    updateHomepage,
    updateTelemetry,
    addPillar,
    updatePillar,
    deletePillar,
    addLeader,
    updateLeader,
    deleteLeader,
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
    updateRankings,
    addTopWing,
    updateTopWing,
    deleteTopWing,
    addTopParticipant,
    updateTopParticipant,
    deleteTopParticipant,
    updateContactSettings,
    deleteInquiry,
    updateInquiryStatus,
    addSocialLink,
    updateSocialLink,
    deleteSocialLink,
    saveCoreCommitteePoster,
    deleteCoreCommitteePoster,
    resetToDefaultSeed,
  } = useData();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [leadershipSubTab, setLeadershipSubTab] = useState<'cabinet' | 'niics' | 'posters'>('cabinet');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // Core Committee Posters State
  const [isPosterModalOpen, setIsPosterModalOpen] = useState(false);
  const [editingPoster, setEditingPoster] = useState<CoreCommitteePoster | null>(null);
  const [posterForm, setPosterForm] = useState<{
    id?: string;
    tenure: string;
    posterUrl: string;
    title: string;
    description: string;
  }>({
    tenure: '2026-27',
    posterUrl: '',
    title: '',
    description: '',
  });
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastType(type);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), type === 'error' ? 6000 : 3500);
  };

  // Dedicated In-App Delete Confirmation Modal State (bypasses iframe sandbox confirm() blockage)
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const requestDelete = (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  }) => {
    setDeleteModal({
      isOpen: true,
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel || 'Delete',
      onConfirm: opts.onConfirm,
    });
  };

  // ================= 1. HOME TAB FORM STATE =================
  const [hpForm, setHpForm] = useState(database.homepage);
  const handleSaveHomepage = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateHomepage(hpForm);
    showToast('Homepage hero content and imagery saved successfully.');
  };

  // ================= 2. ABOUT TAB FORM STATE =================
  const [aboutForm, setAboutForm] = useState({
    aboutText: database.homepage.aboutText || '',
    vision: database.homepage.vision || '',
    mission: database.homepage.mission || '',
  });

  const handleSaveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateHomepage({
      aboutText: aboutForm.aboutText,
      vision: aboutForm.vision,
      mission: aboutForm.mission,
    });
    showToast('About narrative, Vision 2030, and Mission saved.');
  };

  // ================= 2.1 FOUNDATIONAL PILLARS STATE & MODALS =================
  const [isPillarModalOpen, setIsPillarModalOpen] = useState(false);
  const [editingPillar, setEditingPillar] = useState<PillarItem | null>(null);
  const [pillarForm, setPillarForm] = useState({
    name: '',
    englishTitle: '',
    desc: '',
    arabicMotto: '',
    arabicMeaning: '',
    colorName: 'emerald',
    badge: '',
    wingAffiliation: '',
  });

  const handleOpenAddPillar = () => {
    setEditingPillar(null);
    setPillarForm({
      name: '',
      englishTitle: '',
      desc: '',
      arabicMotto: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
      arabicMeaning: '',
      colorName: 'emerald',
      badge: '',
      wingAffiliation: '',
    });
    setIsPillarModalOpen(true);
  };

  const handleOpenEditPillar = (p: PillarItem) => {
    setEditingPillar(p);
    setPillarForm({
      name: p.name,
      englishTitle: p.englishTitle,
      desc: p.desc,
      arabicMotto: p.arabicMotto || '',
      arabicMeaning: p.arabicMeaning || '',
      colorName: p.colorName || 'emerald',
      badge: p.badge || '',
      wingAffiliation: p.wingAffiliation || '',
    });
    setIsPillarModalOpen(true);
  };

  const handleSavePillar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pillarForm.name.trim() || !pillarForm.desc.trim()) {
      showToast('Please provide at least a Pillar Name and Description.');
      return;
    }

    if (editingPillar) {
      await updatePillar(editingPillar.id, pillarForm);
      showToast(`Pillar "${pillarForm.name}" updated successfully.`);
    } else {
      await addPillar(pillarForm);
      showToast(`New Pillar "${pillarForm.name}" added successfully.`);
    }
    setIsPillarModalOpen(false);
  };

  const handleDeletePillar = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete the foundational pillar "${name}"?`)) {
      await deletePillar(id);
      showToast(`Pillar "${name}" deleted.`);
    }
  };

  // ================= 3. UPDATES (ANNOUNCEMENTS) STATE & MODALS =================
  const [isAnnModalOpen, setIsAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'Circular' as Announcement['category'],
    date: new Date().toISOString().split('T')[0],
    summary: '',
    imageUrl: '',
    fileUrl: '',
    isPinned: false,
    urgency: 'normal' as Announcement['urgency'],
  });

  const handleOpenAddAnn = () => {
    setEditingAnn(null);
    setAnnForm({
      title: '',
      category: 'Circular',
      date: new Date().toISOString().split('T')[0],
      summary: '',
      imageUrl: '',
      fileUrl: '',
      isPinned: false,
      urgency: 'normal',
    });
    setIsAnnModalOpen(true);
  };

  const handleOpenEditAnn = (ann: Announcement) => {
    setEditingAnn(ann);
    const img = ann.imageUrl || ann.fileUrl || '';
    const file = ann.fileUrl || ann.imageUrl || '';
    setAnnForm({
      title: ann.title,
      category: ann.category,
      date: ann.date,
      summary: ann.summary,
      imageUrl: img,
      fileUrl: file,
      isPinned: !!ann.isPinned,
      urgency: ann.urgency || 'normal',
    });
    setIsAnnModalOpen(true);
  };

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingAnn) {
      await updateAnnouncement(editingAnn.id, annForm);
      showToast(`Announcement "${annForm.title}" updated.`);
    } else {
      await addAnnouncement(annForm);
      showToast(`New Circular "${annForm.title}" published.`);
    }
    setIsAnnModalOpen(false);
  };

  // ================= 3.5 SOCIAL MEDIA STATE & MODALS =================
  const [isSocialModalOpen, setIsSocialModalOpen] = useState(false);
  const [editingSocial, setEditingSocial] = useState<SocialLink | null>(null);
  const [socialForm, setSocialForm] = useState({
    platform: '',
    url: '',
    icon: 'instagram',
    isActive: true,
    displayOrder: 1,
  });

  const PRESET_ICONS = [
    { id: 'instagram', label: 'Instagram', icon: Instagram, color: 'text-rose-400 bg-rose-950/60 border-rose-800' },
    { id: 'youtube', label: 'YouTube', icon: Youtube, color: 'text-red-500 bg-red-950/60 border-red-800' },
    { id: 'facebook', label: 'Facebook', icon: Facebook, color: 'text-blue-400 bg-blue-950/60 border-blue-800' },
    { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, color: 'text-emerald-400 bg-emerald-950/60 border-emerald-800' },
    { id: 'telegram', label: 'Telegram', icon: Send, color: 'text-sky-400 bg-sky-950/60 border-sky-800' },
    { id: 'twitter', label: 'Twitter / X', icon: Twitter, color: 'text-stone-300 bg-stone-900 border-stone-700' },
    { id: 'linkedin', label: 'LinkedIn', icon: Linkedin, color: 'text-sky-400 bg-sky-950/60 border-sky-800' },
    { id: 'globe', label: 'Website / Portal', icon: Globe, color: 'text-amber-400 bg-amber-950/60 border-amber-800' },
  ];

  const handleOpenAddSocial = () => {
    setEditingSocial(null);
    const nextOrder = (database.socialLinks?.length || 0) + 1;
    setSocialForm({
      platform: '',
      url: 'https://',
      icon: 'instagram',
      isActive: true,
      displayOrder: nextOrder,
    });
    setIsSocialModalOpen(true);
  };

  const handleOpenEditSocial = (link: SocialLink) => {
    setEditingSocial(link);
    setSocialForm({
      platform: link.platform,
      url: link.url,
      icon: (link.icon || 'globe').toLowerCase(),
      isActive: link.isActive !== false,
      displayOrder: link.displayOrder ?? 1,
    });
    setIsSocialModalOpen(true);
  };

  const handleSaveSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!socialForm.platform.trim() || !socialForm.url.trim()) {
      showToast('Please provide platform name and valid URL.', 'error');
      return;
    }
    const ok = editingSocial
      ? await updateSocialLink(editingSocial.id, socialForm)
      : await addSocialLink(socialForm);
    if (!ok) {
      showToast(getLastError() || 'Failed to save social media handle.', 'error');
      return;
    }
    showToast(
      editingSocial
        ? `Social handle "${socialForm.platform}" updated.`
        : `Social handle "${socialForm.platform}" added.`
    );
    setIsSocialModalOpen(false);
  };

  const renderPlatformIcon = (iconName: string, className = "w-5 h-5") => {
    const norm = (iconName || '').toLowerCase().trim();
    switch (norm) {
      case 'instagram':
        return <Instagram className={className} />;
      case 'youtube':
        return <Youtube className={className} />;
      case 'facebook':
        return <Facebook className={className} />;
      case 'whatsapp':
        return <MessageCircle className={className} />;
      case 'telegram':
        return <Send className={className} />;
      case 'twitter':
      case 'x':
        return <Twitter className={className} />;
      case 'linkedin':
        return <Linkedin className={className} />;
      case 'globe':
      case 'website':
        return <Globe className={className} />;
      default:
        return <Globe className={className} />;
    }
  };

  // ================= 4. LEADERSHIP MODAL & FORM STATE =================
  const STANDARD_LEADER_ROLES = [
    'President',
    'General Secretary',
    'Treasurer',
    'Vice President',
    'Joint Secretary',
    'Executive Member',
  ];
  const [editingLeader, setEditingLeader] = useState<Leader | null>(null);
  const [isLeaderModalOpen, setIsLeaderModalOpen] = useState(false);
  const [isCustomLeaderRole, setIsCustomLeaderRole] = useState(false);
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [leaderForm, setLeaderForm] = useState<{
    name: string;
    role: Leader['role'];
    tenure: string;
    photo: string;
    department: string;
    quote: string;
    email: string;
    phone: string;
    order: number | '';
  }>({
    name: '',
    role: 'President' as Leader['role'],
    tenure: '2026-27',
    photo: '',
    department: '',
    quote: '',
    email: '',
    phone: '',
    order: 1,
  });

  const handleOpenAddLeader = () => {
    setEditingLeader(null);
    setIsCustomLeaderRole(false);
    setCustomRoleInput('');
    const curTenure = '2026-27';
    const leadersInTenure = database.leaders.filter((l) => l.tenure === curTenure);
    const maxOrder = leadersInTenure.reduce(
      (max, l) => Math.max(max, typeof l.order === 'number' ? l.order : 0),
      0
    );
    setLeaderForm({
      name: '',
      role: 'President',
      tenure: curTenure,
      photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
      department: 'Department of Islamic Studies',
      quote: '',
      email: '',
      phone: '',
      order: maxOrder + 1,
    });
    setIsLeaderModalOpen(true);
  };

  const handleOpenEditLeader = (ldr: Leader) => {
    setEditingLeader(ldr);
    const isCustom = !STANDARD_LEADER_ROLES.includes(ldr.role);
    setIsCustomLeaderRole(isCustom);
    setCustomRoleInput(isCustom ? ldr.role : '');
    setLeaderForm({
      name: ldr.name,
      role: ldr.role,
      tenure: ldr.tenure,
      photo: ldr.photo,
      department: ldr.department,
      quote: ldr.quote || '',
      email: ldr.email || '',
      phone: ldr.phone || '',
      order: typeof ldr.order === 'number' ? ldr.order : '',
    });
    setIsLeaderModalOpen(true);
  };

  const handleSaveLeader = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalRole = isCustomLeaderRole ? customRoleInput.trim() : leaderForm.role;
    if (!finalRole) {
      showToast('Please specify a role or designation.', 'error');
      return;
    }
    const orderNum = leaderForm.order === '' ? undefined : Number(leaderForm.order);
    const payload = {
      ...leaderForm,
      role: finalRole,
      order: orderNum,
    };
    const ok = editingLeader
      ? await updateLeader(editingLeader.id, payload)
      : await addLeader(payload);
    if (!ok) {
      showToast(getLastError() || 'Failed to save leader. Please verify Supabase connection and admin login.', 'error');
      return;
    }
    if (editingLeader) {
      showToast(`Leader "${leaderForm.name}" updated (Position #${orderNum ?? '-'}).`);
    } else {
      showToast(`New Leader "${leaderForm.name}" appointed at Position #${orderNum ?? '-'}.`);
    }
    setIsLeaderModalOpen(false);
  };

  const handleQuickUpdateLeaderOrder = async (leader: Leader, newOrder: number) => {
    if (newOrder < 1) return;
    const ok = await updateLeader(leader.id, { ...leader, order: newOrder });
    if (!ok) {
      showToast(getLastError() || `Failed to update position for "${leader.name}".`, 'error');
      return;
    }
    showToast(`"${leader.name}" set to Position #${newOrder}.`);
  };

  // ================= 4.2 NIICS IN-CHARGE MODAL & STATE =================
  const [editingNIICS, setEditingNIICS] = useState<NIICSInCharge | null>(null);
  const [isNIICSModalOpen, setIsNIICSModalOpen] = useState(false);
  const [niicsForm, setNIICSForm] = useState({
    name: '',
    designation: 'Central NIICS In-Charge & Off-Campus Director',
    tenure: '2026-27',
    photo: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=900&q=80',
    department: 'Central Directorate of Off-Campus Affairs & Academic Harmonization',
    jurisdiction: 'Supervisory Jurisdiction across all 6 Recognized Off-Campuses',
    campusesText:
      'DH NIICS Chemmad, DH NIICS Hangal, DH NIICS Punganur, DH NIICS Maharashtra, DH NIICS Assam, DH NIICS West Bengal',
    quote: '',
    email: '',
    phone: '',
    officeLocation: 'Directorate Wing, Central Secretariat Quadrangle, Gate 4',
  });

  const handleOpenAddNIICS = () => {
    setEditingNIICS(null);
    setNIICSForm({
      name: '',
      designation: 'Central NIICS In-Charge & Off-Campus Director',
      tenure: '2026-27',
      photo: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=900&q=80',
      department: 'Central Directorate of Off-Campus Affairs & Academic Harmonization',
      jurisdiction: 'Supervisory Jurisdiction across all 6 Recognized Off-Campuses',
      campusesText:
        'DH NIICS Chemmad, DH NIICS Hangal, DH NIICS Punganur, DH NIICS Maharashtra, DH NIICS Assam, DH NIICS West Bengal',
      quote: '',
      email: '',
      phone: '',
      officeLocation: 'Directorate Wing, Central Secretariat Quadrangle, Gate 4',
    });
    setIsNIICSModalOpen(true);
  };

  const handleOpenEditNIICS = (item: NIICSInCharge) => {
    setEditingNIICS(item);
    setNIICSForm({
      name: item.name,
      designation: item.designation,
      tenure: item.tenure,
      photo: item.photo,
      department: item.department,
      jurisdiction: item.jurisdiction || '',
      campusesText: item.campuses ? item.campuses.join(', ') : '',
      quote: item.quote || '',
      email: item.email || '',
      phone: item.phone || '',
      officeLocation: item.officeLocation || '',
    });
    setIsNIICSModalOpen(true);
  };

  const handleSaveNIICS = async (e: React.FormEvent) => {
    e.preventDefault();
    const campuses = niicsForm.campusesText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const payload = {
      name: niicsForm.name,
      designation: niicsForm.designation,
      tenure: niicsForm.tenure,
      photo: niicsForm.photo,
      department: niicsForm.department,
      jurisdiction: niicsForm.jurisdiction,
      campuses,
      quote: niicsForm.quote,
      email: niicsForm.email,
      phone: niicsForm.phone,
      officeLocation: niicsForm.officeLocation,
    };

    const ok = editingNIICS
      ? await updateNIICSInCharge(editingNIICS.id, payload)
      : await addNIICSInCharge(payload);
    if (!ok) {
      showToast(getLastError() || 'Failed to save NIICS In-Charge. Please check Supabase session and permissions.', 'error');
      return;
    }
    if (editingNIICS) {
      showToast(`NIICS In-Charge "${payload.name}" updated successfully.`);
    } else {
      showToast(`New NIICS In-Charge "${payload.name}" added successfully.`);
    }
    setIsNIICSModalOpen(false);
  };

  // ================= 4B. CORE COMMITTEE POSTERS HANDLERS =================
  const handleOpenAddPoster = () => {
    setEditingPoster(null);
    setPosterForm({
      tenure: '2026-27',
      posterUrl: '',
      title: 'ANJUMAN-E-HUDA Official Core Committee 2026-27',
      description: 'Official ceremonial A4 proclamation and committee directory for the executive academic session.',
    });
    setIsPosterModalOpen(true);
  };

  const handleOpenEditPoster = (poster: CoreCommitteePoster) => {
    setEditingPoster(poster);
    setPosterForm({
      id: poster.id,
      tenure: poster.tenure,
      posterUrl: poster.posterUrl,
      title: poster.title || '',
      description: poster.description || '',
    });
    setIsPosterModalOpen(true);
  };

  const handleSavePoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posterForm.posterUrl.trim()) {
      showToast('Please upload or provide an A4 poster image URL.');
      return;
    }
    if (!posterForm.tenure.trim()) {
      showToast('Please specify the academic year / tenure (e.g. 2026-27).');
      return;
    }

    const payload = {
      tenure: posterForm.tenure.trim(),
      posterUrl: posterForm.posterUrl.trim(),
      title: posterForm.title.trim() || `Core Committee ${posterForm.tenure.trim()}`,
      description: posterForm.description.trim(),
    };

    const success = await saveCoreCommitteePoster(payload, editingPoster?.id);
    if (success) {
      showToast(editingPoster ? 'Core Committee poster updated.' : 'New Core Committee poster published.');
      setIsPosterModalOpen(false);
    } else {
      showToast(getLastError() || 'Failed to save Core Committee poster.', 'error');
    }
  };

  // ================= 5. PARTICIPANTS (WINGS) MODAL & STATE =================
  const [editingWing, setEditingWing] = useState<Wing | null>(null);
  const [isWingModalOpen, setIsWingModalOpen] = useState(false);
  const [isAddWingModalOpen, setIsAddWingModalOpen] = useState(false);

  // Quick change leader photo state (Chairman or Convener)
  const [changeLeaderPhotoModal, setChangeLeaderPhotoModal] = useState<{
    isOpen: boolean;
    wing: Wing | null;
    role: 'chairman' | 'convener';
    newPhotoUrl: string;
    isSaving: boolean;
  } | null>(null);

  const handleOpenChangeLeaderPhoto = (wing: Wing, role: 'chairman' | 'convener') => {
    const currentPhoto =
      role === 'chairman'
        ? wing.chairman?.photo || wing.chairmanPhoto || wing.manager?.photo || ''
        : wing.convener?.photo || wing.convenerPhoto || '';
    setChangeLeaderPhotoModal({
      isOpen: true,
      wing,
      role,
      newPhotoUrl: currentPhoto,
      isSaving: false,
    });
  };

  const handleSaveChangedLeaderPhoto = async () => {
    if (!changeLeaderPhotoModal || !changeLeaderPhotoModal.wing) return;
    const { wing, role, newPhotoUrl } = changeLeaderPhotoModal;
    setChangeLeaderPhotoModal((prev) => (prev ? { ...prev, isSaving: true } : null));

    try {
      let ok = false;
      if (role === 'chairman') {
        const updatedChairman = {
          name: wing.chairman?.name || wing.manager?.name || '',
          contact: wing.chairman?.contact || wing.manager?.contact || '',
          photo: newPhotoUrl,
        };
        ok = await updateWing(wing.id, {
          chairman: updatedChairman,
          chairmanPhoto: newPhotoUrl,
          manager: updatedChairman,
        });
        if (ok) {
          showToast(`Chairman photo for "${wing.name}" updated successfully.`);
        }
      } else {
        const updatedConvener = {
          name: typeof wing.convener === 'object' ? wing.convener?.name || '' : (wing.convener || ''),
          contact: typeof wing.convener === 'object' ? wing.convener?.contact || '' : '',
          photo: newPhotoUrl,
        };
        ok = await updateWing(wing.id, {
          convener: updatedConvener,
          convenerPhoto: newPhotoUrl,
        });
        if (ok) {
          showToast(`Convener photo for "${wing.name}" updated successfully.`);
        }
      }
      if (!ok) {
        showToast(getLastError() || 'Failed to save wing leader photo to Supabase.', 'error');
        setChangeLeaderPhotoModal((prev) => (prev ? { ...prev, isSaving: false } : null));
        return;
      }
      setChangeLeaderPhotoModal(null);
    } catch (err: any) {
      showToast(err.message || 'Error updating leader photo', 'error');
      setChangeLeaderPhotoModal((prev) => (prev ? { ...prev, isSaving: false } : null));
    }
  };

  const [newWingForm, setNewWingForm] = useState({
    name: '',
    shortName: '',
    description: '',
    iconName: 'BookOpen',
    status: 'Active' as Wing['status'],
    currentTenure: '2026-27',
    chairman: { name: '', phone: '', contact: '', photo: '' },
    convener: { name: '', phone: '', contact: '', photo: '' },
  });

  const handleOpenEditWing = (w: Wing) => {
    // Ensure chairman & convener are initialized with photos
    const chairmanPhoto = w.chairman?.photo || w.chairmanPhoto || w.manager?.photo || '';
    const convenerPhoto = w.convener?.photo || w.convenerPhoto || '';
    const initializedWing: Wing = {
      ...w,
      chairman: {
        name: w.chairman?.name || w.manager?.name || '',
        contact: w.chairman?.contact || w.manager?.contact || '',
        photo: chairmanPhoto,
      },
      chairmanPhoto,
      manager: {
        name: w.chairman?.name || w.manager?.name || '',
        contact: w.chairman?.contact || w.manager?.contact || '',
        photo: chairmanPhoto,
      },
      convener: {
        name: w.convener?.name || '',
        contact: w.convener?.contact || '',
        photo: convenerPhoto,
      },
      convenerPhoto,
    };
    setEditingWing(initializedWing);
    setIsWingModalOpen(true);
  };

  const handleSaveNewWing = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await addWing({
      ...newWingForm,
      chairmanPhoto: newWingForm.chairman.photo,
      convenerPhoto: newWingForm.convener.photo,
      manager: newWingForm.chairman,
      history: [],
    });
    if (!ok) {
      showToast(getLastError() || 'Failed to create wing in Supabase.', 'error');
      return;
    }
    showToast(`New Wing "${newWingForm.name}" created.`);
    setIsAddWingModalOpen(false);
    setNewWingForm({
      name: '',
      shortName: '',
      description: '',
      iconName: 'BookOpen',
      status: 'Active',
      currentTenure: '2026-27',
      chairman: { name: '', phone: '', contact: '', photo: '' },
      convener: { name: '', phone: '', contact: '', photo: '' },
    });
  };

  // ================= 5.1 WING CONDUCTED PROGRAMS STATE & HANDLERS =================
  const [wingSubTab, setWingSubTab] = useState<'wings' | 'programs'>('wings');
  const [isWingProgramModalOpen, setIsWingProgramModalOpen] = useState(false);
  const [editingWingProgram, setEditingWingProgram] = useState<WingProgram | null>(null);
  const [wingProgramForm, setWingProgramForm] = useState<{
    id?: string;
    wingId: string;
    wingName: string;
    title: string;
    targetClass: string;
    date: string;
    academicYear: string;
    month: string;
    venue: string;
    description: string;
    status: 'Completed' | 'Upcoming' | 'Ongoing';
  }>({
    wingId: '',
    wingName: '',
    title: '',
    targetClass: 'Aliya 1st Year',
    date: new Date().toISOString().split('T')[0],
    academicYear: '2026-27',
    month: 'October',
    venue: '',
    description: '',
    status: 'Completed',
  });

  const [adminWingFilter, setAdminWingFilter] = useState<string>('All');
  const [adminWingYearFilter, setAdminWingYearFilter] = useState<string>('All');
  const [adminWingMonthFilter, setAdminWingMonthFilter] = useState<string>('All');
  const [adminWingSearch, setAdminWingSearch] = useState<string>('');
  const [wingModalMode, setWingModalMode] = useState<'full' | 'quick' | 'excel'>('full');
  const [isBulkProgramsModalOpen, setIsBulkProgramsModalOpen] = useState(false);
  const [bulkProgramsDefaultWingId, setBulkProgramsDefaultWingId] = useState<string>('core-committee');
  const [bulkProgramsInitialMode, setBulkProgramsInitialMode] = useState<'excel' | 'quick'>('excel');

  const handleOpenBulkPrograms = (wingId = 'core-committee', initialMode: 'excel' | 'quick' = 'excel') => {
    setBulkProgramsDefaultWingId(wingId);
    setBulkProgramsInitialMode(initialMode);
    setIsBulkProgramsModalOpen(true);
  };

  const handleOpenAddWingProgram = (preselectedWingId?: string) => {
    setEditingWingProgram(null);
    setWingModalMode('full');
    const defaultWing =
      database.wings.find((w) => w.id === preselectedWingId) ||
      database.wings[0] || { id: 'wing_1790240873124', name: 'IIC WING', currentTenure: '2026-27' };
    const today = new Date().toISOString().split('T')[0];
    const monthName = new Date().toLocaleString('en-US', { month: 'long' });

    setWingProgramForm({
      wingId: defaultWing.id,
      wingName: defaultWing.name,
      title: '',
      targetClass: 'Aliya 1st Year',
      date: today,
      academicYear: defaultWing.currentTenure || '2026-27',
      month: monthName,
      venue: '',
      description: '',
      status: 'Completed',
    });
    setIsWingProgramModalOpen(true);
  };

  const handleOpenEditWingProgram = (prog: WingProgram) => {
    setEditingWingProgram(prog);
    setWingModalMode('full');
    setWingProgramForm({
      id: prog.id,
      wingId: prog.wingId,
      wingName: prog.wingName || '',
      title: prog.title,
      targetClass: prog.targetClass,
      date: prog.date,
      academicYear: prog.academicYear,
      month: prog.month,
      venue: prog.venue || '',
      description: prog.description || '',
      status: prog.status || 'Completed',
    });
    setIsWingProgramModalOpen(true);
  };

  const handleOpenAddCoreCommitteeProgram = () => {
    setEditingWingProgram(null);
    setWingModalMode('full');
    setWingProgramForm({
      id: '',
      wingId: 'core-committee',
      wingName: 'Core Committee',
      title: '',
      targetClass: 'All Campus Students & Scholars',
      date: new Date().toISOString().split('T')[0],
      academicYear: '2026-27',
      month: 'October',
      venue: 'Central Secretariat Quadrangle',
      description: '',
      status: 'Completed',
    });
    setIsWingProgramModalOpen(true);
  };

  const handleSaveWingProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedWing = database.wings.find((w) => w.id === wingProgramForm.wingId);
    const finalWingName =
      wingProgramForm.wingId === 'core-committee'
        ? 'Core Committee'
        : selectedWing?.name || wingProgramForm.wingName || 'Specialized Wing';

    let month = wingProgramForm.month;
    if (wingProgramForm.date) {
      try {
        const d = new Date(wingProgramForm.date);
        if (!isNaN(d.getTime())) {
          month = d.toLocaleString('en-US', { month: 'long' });
        }
      } catch {}
    }

    const payload: Omit<WingProgram, 'id'> = {
      wingId: wingProgramForm.wingId,
      wingName: finalWingName,
      title: wingProgramForm.title.trim(),
      targetClass: wingProgramForm.targetClass.trim(),
      date: wingProgramForm.date,
      academicYear: wingProgramForm.academicYear,
      month: month || 'October',
      venue: wingProgramForm.venue.trim(),
      description: wingProgramForm.description.trim(),
      status: wingProgramForm.status,
    };

    if (editingWingProgram) {
      const ok = await updateWingProgram(editingWingProgram.id, payload);
      if (!ok) {
        showToast(getLastError() || `Failed to update "${payload.title}".`, 'error');
        return;
      }
      showToast(`Wing program "${payload.title}" updated.`);
    } else {
      const ok = await addWingProgram(payload);
      if (!ok) {
        showToast(getLastError() || `Failed to save "${payload.title}" to Supabase.`, 'error');
        return;
      }
      showToast(`Program "${payload.title}" recorded for ${finalWingName}.`);
    }
    setIsWingProgramModalOpen(false);
  };

  // Adding history tenure inside editing wing
  const [newHistoryEntry, setNewHistoryEntry] = useState<WingHistoryEntry>({
    tenure: '2025-26',
    chairman: '',
    convener: '',
  });

  const handleAddWingHistory = async () => {
    if (!editingWing) return;
    const entryToSave: WingHistoryEntry = {
      ...newHistoryEntry,
      manager: newHistoryEntry.chairman,
    };
    const updatedHistory = [...(editingWing.history || []), entryToSave];
    await updateWing(editingWing.id, { history: updatedHistory });
    setEditingWing({ ...editingWing, history: updatedHistory });
    showToast(`Tenure ${newHistoryEntry.tenure} added to ${editingWing.shortName} archives.`);
    setNewHistoryEntry({
      tenure: '2024-25',
      chairman: '',
      convener: '',
    });
  };

  // ================= 6. PROGRAMS MODAL & STATE =================
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);
  const [isProgramModalOpen, setIsProgramModalOpen] = useState(false);
  const [customProgramCategories, setCustomProgramCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('anjuman_custom_program_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isAddingProgramCategory, setIsAddingProgramCategory] = useState(false);
  const [newProgramCategoryInput, setNewProgramCategoryInput] = useState('');

  const availableProgramCategories = useMemo(() => {
    const set = new Set([
      'Academic',
      'Cultural',
      'Leadership',
      'Outreach',
      'Sports',
      ...customProgramCategories,
    ]);
    database.programs.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [customProgramCategories, database.programs]);

  const handleAddNewCategory = (catName: string) => {
    const trimmed = catName.trim();
    if (!trimmed) return;
    if (!customProgramCategories.includes(trimmed)) {
      const updated = [...customProgramCategories, trimmed];
      setCustomProgramCategories(updated);
      try {
        localStorage.setItem('anjuman_custom_program_categories', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
    }
    setProgForm((prev) => ({ ...prev, category: trimmed }));
    setIsAddingProgramCategory(false);
    setNewProgramCategoryInput('');
    showToast(`New category "${trimmed}" added!`);
  };

  const [progForm, setProgForm] = useState({
    title: '',
    category: 'Academic' as Program['category'],
    wingId: 'core-committee',
    wingName: 'Core Committee',
    date: new Date().toISOString().split('T')[0],
    time: '10:00 AM',
    venue: 'Central Quadrangle, Main Campus',
    banner: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80',
    description: '',
    tags: 'Colloquium, Students',
    status: 'Upcoming' as Program['status'],
  });

  const handleOpenAddProgram = () => {
    setEditingProgram(null);
    setProgForm({
      title: '',
      category: 'Academic',
      wingId: 'core-committee',
      wingName: 'Core Committee',
      date: new Date().toISOString().split('T')[0],
      time: '10:00 AM',
      venue: 'Central Quadrangle, Main Campus',
      banner: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80',
      description: '',
      tags: 'Symposium, Debate',
      status: 'Upcoming',
    });
    setIsProgramModalOpen(true);
  };

  const handleOpenEditProgram = (prog: Program) => {
    setEditingProgram(prog);
    setProgForm({
      title: prog.title,
      category: prog.category,
      wingId: prog.wingId || 'core-committee',
      wingName: prog.wingName || 'Core Committee',
      date: prog.date,
      time: prog.time,
      venue: prog.venue,
      banner: prog.banner,
      description: prog.description,
      tags: prog.tags.join(', '),
      status: prog.status,
    });
    setIsProgramModalOpen(true);
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    const tagArray = progForm.tags.split(',').map((t) => t.trim()).filter(Boolean);

    let month = 'October';
    let academicYear = '2026-27';
    if (progForm.date) {
      try {
        const d = new Date(progForm.date);
        if (!isNaN(d.getTime())) {
          month = d.toLocaleString('en-US', { month: 'long' });
          const yr = d.getFullYear();
          const m = d.getMonth() + 1;
          academicYear = m >= 5 ? `${yr}-${String(yr + 1).slice(-2)}` : `${yr - 1}-${String(yr).slice(-2)}`;
        }
      } catch {}
    }

    const selectedWingObj = database.wings.find((w) => w.id === progForm.wingId);
    const finalWingName =
      progForm.wingId === 'core-committee'
        ? 'Core Committee'
        : selectedWingObj?.name || progForm.wingName || 'Specialized Wing';

    const payload = {
      ...progForm,
      wingId: progForm.wingId,
      wingName: finalWingName,
      month,
      academicYear,
      targetClass: progForm.tags || 'All Campus Students',
      tags: tagArray,
    };

    if (editingProgram) {
      await updateProgram(editingProgram.id, payload);
      showToast(`Program "${progForm.title}" updated.`);
    } else {
      await addProgram(payload);
      showToast(`New Program "${progForm.title}" scheduled.`);
    }
    setIsProgramModalOpen(false);
  };

  // Highlights Photo Gallery state
  const [isHighlightModalOpen, setIsHighlightModalOpen] = useState(false);
  const [hlForm, setHlForm] = useState({
    title: '',
    category: 'Event' as HighlightItem['category'],
    imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80',
    date: new Date().toISOString().split('T')[0],
    description: '',
  });

  const handleSaveHighlight = async (e: React.FormEvent) => {
    e.preventDefault();
    await addHighlight({
      ...hlForm,
      tags: ['Gallery'],
    });
    showToast(`Highlight photo "${hlForm.title}" added to gallery.`);
    setIsHighlightModalOpen(false);
  };

  // ================= 7. RANKINGS MODAL & STATE =================
  const [isTopWingModalOpen, setIsTopWingModalOpen] = useState(false);
  const [topWingForm, setTopWingForm] = useState<TopWingStanding>({
    rank: 1,
    wingName: '',
    points: 500,
    badge: 'Championship Contender',
  });

  const [isTopParticipantModalOpen, setIsTopParticipantModalOpen] = useState(false);
  const [topPartForm, setTopPartForm] = useState<TopParticipant>({
    rank: 1,
    name: '',
    department: '',
    points: 300,
    eventsWon: 2,
    photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
  });

  const handleSaveTopWing = async (e: React.FormEvent) => {
    e.preventDefault();
    await addTopWing(topWingForm);
    showToast(`Wing "${topWingForm.wingName}" added to leaderboard.`);
    setIsTopWingModalOpen(false);
  };

  const handleSaveTopParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    await addTopParticipant(topPartForm);
    showToast(`Participant "${topPartForm.name}" added to Scholastic Laureates.`);
    setIsTopParticipantModalOpen(false);
  };

  // Achievements metrics
  const [achForm, setAchForm] = useState(database.achievements);
  const handleSaveAchievements = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateAchievements(achForm);
    showToast('Achievements statistics updated.');
  };


  // ================= 9. CONTACT MODAL & STATE =================
  const [contactForm, setContactForm] = useState<ContactSettings>(
    database.contactSettings || {
      campusAddress: 'Darul Huda Islamic University',
      officialEmail: 'anjumanehuda@dhiu.in',
      helplinePhone: '+91 98765 43210',
      secondaryPhone: '+91 98765 43211',
      officeHours: 'Monday – Saturday: 08:30 AM – 06:00 PM',
      emergencyDesk: 'Active',
    }
  );

  useEffect(() => {
    if (database.contactSettings) {
      setContactForm(database.contactSettings);
    }
  }, [database.contactSettings]);

  const handleSaveContactSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateContactSettings(contactForm);
    showToast('Central Secretariat contact settings updated.');
  };

  // ================= TELEMETRY (HERO STATS) STATE & HANDLERS =================
  const [telemetryForm, setTelemetryForm] = useState<TelemetrySettings>(
    database.telemetry || defaultTelemetrySettings
  );
  const [isSavingTelemetry, setIsSavingTelemetry] = useState(false);

  useEffect(() => {
    if (database.telemetry) {
      setTelemetryForm(database.telemetry);
    }
  }, [database.telemetry]);

  const handleCardFieldChange = (
    index: number,
    field: keyof TelemetryCard,
    value: string | number
  ) => {
    setTelemetryForm((prev) => {
      const currentCards =
        prev.cards && prev.cards.length > 0 ? [...prev.cards] : [...defaultTelemetrySettings.cards];
      currentCards[index] = {
        ...currentCards[index],
        [field]: value,
      };
      return {
        ...prev,
        cards: currentCards,
      };
    });
  };

  const handleSaveTelemetry = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingTelemetry(true);
    try {
      await updateTelemetry(telemetryForm);
      showToast('Real-Time Union Telemetry & Hero Stats saved to Supabase successfully!');
    } catch (err: any) {
      showToast('Failed to save telemetry. Please check connection.');
    } finally {
      setIsSavingTelemetry(false);
    }
  };

  const handleResetTelemetry = async () => {
    if (window.confirm('Reset all Telemetry & Hero Stats to default recommended values?')) {
      setTelemetryForm(defaultTelemetrySettings);
      await updateTelemetry(defaultTelemetrySettings);
      showToast('Telemetry reset to defaults and saved to Supabase.');
    }
  };

  // Admin Navigation Menu Items - EXACT 1:1 Match with the user requested layout
  const navMenuItems = [
    { id: 'overview' as AdminTab, label: 'Overview', icon: LayoutDashboard },
    { id: 'banners' as AdminTab, label: 'BANNERS', icon: Sparkles },
    { id: 'report' as AdminTab, label: 'REPORT', icon: FileSpreadsheet },
    { id: 'home' as AdminTab, label: 'Home', icon: Home },
    { id: 'telemetry' as AdminTab, label: 'Telemetry & Stats', icon: Activity },
    { id: 'about' as AdminTab, label: 'About', icon: BookOpen },
    { id: 'updates' as AdminTab, label: 'Updates', icon: Bell },
    { id: 'social' as AdminTab, label: 'Social Media', icon: Share2 },
    { id: 'leadership' as AdminTab, label: 'Leadership', icon: Users },
    { id: 'participants' as AdminTab, label: 'Wings', icon: Layers },
    { id: 'programs' as AdminTab, label: 'Programs', icon: Calendar },
    { id: 'rankings' as AdminTab, label: 'Rankings', icon: Trophy },
    { id: 'contact' as AdminTab, label: 'Contact', icon: Mail },
    { id: 'media' as AdminTab, label: 'Media Library', icon: ImageIcon },
  ];

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans">
      {/* Top Admin Header */}
      <header className="h-16 bg-stone-900 border-b border-stone-800 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-stone-300 p-0.5 shadow flex items-center justify-center overflow-hidden">
            <img
              src="https://i.postimg.cc/ZKC5Cf1Z/image.png"
              alt="ANJUMAN-E-HUDA Official Logo"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-white tracking-tight">
              ANJUMAN-E-HUDA Admin Suite
            </h1>
            <p className="text-[10px] text-emerald-400 font-mono">
              Central Union Executive Management System
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveView('site')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live Site</span>
          </button>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/80 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit Admin</span>
          </button>
        </div>
      </header>

      {/* Main Admin Body: Sidebar + Main Panels */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Dedicated Admin Sidebar */}
        <aside className="w-full md:w-64 bg-stone-900/95 border-r border-stone-800 p-4 space-y-1 shrink-0">
          <div className="px-3 py-2 text-[10px] font-mono uppercase text-stone-400 tracking-wider">
            EXECUTIVE SECTORS
          </div>

          {navMenuItems.map((item, idx) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={`admin-nav-${item.id}-${idx}`}
                id={`admin-menu-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950 font-bold'
                    : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-stone-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-6 mt-6 border-t border-stone-800/80 px-2 space-y-3 text-xs text-stone-400">
            <div>
              <span className="text-[10px] text-stone-500 font-mono block">DATABASE STATUS</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1.5 text-xs mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Persistent JSON DB Connected
              </span>
            </div>

            <button
              onClick={() => {
                requestDelete({
                  title: 'Reset Database to Factory Defaults',
                  message: 'Are you sure you want to reset all portal content, events, wings, and members back to initial seed data? Any recent custom modifications will be reverted.',
                  confirmLabel: 'Reset Data',
                  onConfirm: async () => {
                    await resetToDefaultSeed();
                    showToast('Database reset to initial sample records.');
                  },
                });
              }}
              className="text-[11px] text-stone-400 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Seed Data
            </button>
          </div>
        </aside>

        {/* Content Viewport */}
        <main className="flex-1 p-6 sm:p-8 overflow-y-auto bg-stone-950">
          {/* Toast Notification */}
          {toastMessage && (
            <div
              className={`fixed bottom-6 right-6 z-50 max-w-md p-4 rounded-xl shadow-2xl text-white text-xs font-semibold flex items-start gap-2.5 animate-slideUp border ${
                toastType === 'error'
                  ? 'bg-red-950 border-red-500 text-red-100'
                  : 'bg-emerald-900 border-emerald-500 text-white'
              }`}
            >
              {toastType === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <span>{toastMessage}</span>
            </div>
          )}

          {/* ================= TAB 0: OVERVIEW ================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6 max-w-5xl">
              <div>
                <h2 className="text-2xl font-bold font-heading text-white">Central Admin Overview</h2>
                <p className="text-xs text-stone-400 mt-1">
                  Welcome back, <strong className="text-emerald-400">{adminUser?.username}</strong>. Full
                  management control over ANJUMAN-E-HUDA multi-page sectors.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div
                  onClick={() => setActiveTab('leadership')}
                  className="p-5 rounded-2xl bg-stone-900 border border-stone-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-stone-400 font-medium">Executive Leaders</span>
                  <p className="text-2xl font-bold font-heading text-white mt-1">
                    {database.leaders.length}
                    <span className="text-xs text-amber-400 font-mono font-normal ml-2">
                      + {(database.niicsInCharge || []).length} NIICS
                    </span>
                  </p>
                </div>
                <div
                  onClick={() => setActiveTab('programs')}
                  className="p-5 rounded-2xl bg-stone-900 border border-stone-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-stone-400 font-medium">Scheduled Programs</span>
                  <p className="text-2xl font-bold font-heading text-white mt-1">
                    {database.programs.length}
                  </p>
                </div>
                <div
                  onClick={() => setActiveTab('participants')}
                  className="p-5 rounded-2xl bg-stone-900 border border-stone-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-stone-400 font-medium">Specialized Wings</span>
                  <p className="text-2xl font-bold font-heading text-white mt-1">
                    {database.wings.length}
                  </p>
                </div>
                <div
                  onClick={() => setActiveTab('updates')}
                  className="p-5 rounded-2xl bg-stone-900 border border-stone-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-stone-400 font-medium">Dispatches & Circulars</span>
                  <p className="text-2xl font-bold font-heading text-white mt-1">
                    {database.announcements.length}
                  </p>
                </div>
              </div>

              {/* Quick Actions Panel */}
              <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Direct Section Shortcuts
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={handleOpenAddProgram}
                    className="p-3.5 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-semibold text-stone-200 flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>Post New Program</span>
                  </button>
                  <button
                    onClick={handleOpenAddLeader}
                    className="p-3.5 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-semibold text-stone-200 flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    <span>Appoint Leader</span>
                  </button>
                  <button
                    onClick={handleOpenAddAnn}
                    className="p-3.5 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-semibold text-stone-200 flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-sky-400" />
                    <span>Issue Circular / Notice</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('banners')}
                    className="p-3.5 bg-stone-950 hover:bg-stone-800 border border-emerald-900/60 hover:border-emerald-500 rounded-xl text-xs font-semibold text-emerald-300 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span>Manage Banners ({database.banners?.length || 0})</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('report')}
                    className="p-3.5 bg-stone-950 hover:bg-stone-800 border border-emerald-500/40 hover:border-emerald-400 rounded-xl text-xs font-bold text-emerald-300 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>Excel Reports & Ledger</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('telemetry')}
                    className="p-3.5 bg-stone-950 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-semibold text-stone-200 flex items-center gap-2 cursor-pointer"
                  >
                    <Activity className="w-4 h-4 text-emerald-400" />
                    <span>Manage Telemetry & Stats</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB: BANNERS (DYNAMIC 5-SECOND ROTATING BANNERS) ================= */}
          {activeTab === 'banners' && (
            <BannersManagementTab showToast={showToast} requestDelete={requestDelete} />
          )}

          {/* ================= TAB: REPORT (WINGS & CORE COMMITTEE EXCEL REPORTS) ================= */}
          {activeTab === 'report' && (
            <ReportsManagementTab
              showToast={showToast}
              requestDelete={requestDelete}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
            />
          )}

          {/* ================= TAB 1: HOME ================= */}
          {activeTab === 'home' && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h2 className="text-xl font-bold font-heading text-white">Manage Home Section</h2>
                <p className="text-xs text-stone-400 mt-1">
                  Upload hero background banner, customize bold title, subtitle, badge, and call-to-actions.
                </p>
              </div>

              <form onSubmit={handleSaveHomepage} className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Hero Section Bold Title
                  </label>
                  <input
                    type="text"
                    required
                    value={hpForm.heroTitle}
                    onChange={(e) => setHpForm({ ...hpForm, heroTitle: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Hero Subtitle & Motto
                  </label>
                  <textarea
                    rows={3}
                    value={hpForm.heroSubtitle}
                    onChange={(e) => setHpForm({ ...hpForm, heroSubtitle: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">
                      Hero Badge Label
                    </label>
                    <input
                      type="text"
                      value={hpForm.heroBadge}
                      onChange={(e) => setHpForm({ ...hpForm, heroBadge: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">
                      Hero Background Image URL
                    </label>
                    <input
                      type="text"
                      value={hpForm.heroBgUrl}
                      onChange={(e) => setHpForm({ ...hpForm, heroBgUrl: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Drag and Drop Image Upload Zone for Hero */}
                <MediaUploadZone
                  bucket="gallery"
                  label="Upload New Hero Background Banner"
                  currentUrl={hpForm.heroBgUrl}
                  onUploadSuccess={(url) => setHpForm({ ...hpForm, heroBgUrl: url })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-stone-800">
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">
                      CTA Button 1 Label
                    </label>
                    <input
                      type="text"
                      value={hpForm.ctaMissionLabel || 'Discover Mission'}
                      onChange={(e) => setHpForm({ ...hpForm, ctaMissionLabel: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">
                      CTA Button 2 Label
                    </label>
                    <input
                      type="text"
                      value={hpForm.ctaProgramsLabel || 'Recent Programs'}
                      onChange={(e) => setHpForm({ ...hpForm, ctaProgramsLabel: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950 flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Home Settings</span>
                </button>
              </form>
            </div>
          )}

          {/* ================= TAB: TELEMETRY & HERO STATS ================= */}
          {activeTab === 'telemetry' && (
            <div className="space-y-6 max-w-5xl">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-400" />
                    <h2 className="text-xl font-bold font-heading text-white">
                      Real-Time Union Telemetry & Hero Stats
                    </h2>
                  </div>
                  <p className="text-xs text-stone-400 mt-1">
                    Live control panel for homepage hero metrics cards, academic session tag, trends, and counter values. All data syncs with Supabase.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetTelemetry}
                    className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveTelemetry()}
                    disabled={isSavingTelemetry}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950 flex items-center gap-2 transition-all cursor-pointer"
                  >
                    {isSavingTelemetry ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{isSavingTelemetry ? 'Saving to Supabase...' : 'Save to Supabase'}</span>
                  </button>
                </div>
              </div>

              {/* Real-time Interactive Live Preview */}
              <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
                      Live Front-End Preview
                    </span>
                  </div>
                  <span className="text-[10px] text-stone-400 font-mono">
                    Instant preview of homepage telemetry banner
                  </span>
                </div>

                {/* Banner Preview */}
                <div className="bg-stone-950 rounded-xl p-4 sm:p-5 border border-stone-800/80 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono pb-2 border-b border-stone-900">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                      </span>
                      <span className="font-semibold uppercase text-stone-300">
                        {telemetryForm.title || 'Real-Time Union Telemetry'}
                      </span>
                      <span className="text-stone-600">•</span>
                      <span className="text-emerald-400">
                        {telemetryForm.academicSession || 'Academic Session 2026–27'}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500 flex items-center gap-1">
                      <span>{telemetryForm.hintText || 'Click any card to explore section'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-stone-400" />
                    </div>
                  </div>

                  {/* 4 Cards Grid Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Card 1 Preview */}
                    <div className="relative p-4 rounded-xl bg-gradient-to-b from-stone-900/90 to-stone-900/40 border border-stone-800/80 shadow-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-500/30 text-emerald-400">
                          {telemetryForm.cards?.[0]?.badge || 'CAMPUS WIDE'}
                        </span>
                        <div className="w-7 h-7 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
                          <Users className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-white tracking-tight">
                        {telemetryForm.cards?.[0]?.value || 0}
                        {telemetryForm.cards?.[0]?.suffix || '+'}
                      </div>
                      <div className="text-xs font-semibold text-stone-200 mt-1">
                        {telemetryForm.cards?.[0]?.label || 'Active Scholars & Members'}
                      </div>
                      <div className="text-[11px] text-emerald-400/90 font-mono mt-2">
                        {telemetryForm.cards?.[0]?.trend || '+14% Growth'}
                      </div>
                    </div>

                    {/* Card 2 Preview */}
                    <div className="relative p-4 rounded-xl bg-gradient-to-b from-stone-900/90 to-stone-900/40 border border-stone-800/80 shadow-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-950/70 border border-amber-500/30 text-amber-400">
                          {telemetryForm.cards?.[1]?.badge || 'STATE & NATIONAL'}
                        </span>
                        <div className="w-7 h-7 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-400 flex items-center justify-center">
                          <Trophy className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-white tracking-tight">
                        {telemetryForm.cards?.[1]?.value || 0}
                        {telemetryForm.cards?.[1]?.suffix || '+'}
                      </div>
                      <div className="text-xs font-semibold text-stone-200 mt-1">
                        {telemetryForm.cards?.[1]?.label || 'Recognized Achievements'}
                      </div>
                      <div className="text-[11px] text-amber-400/90 font-mono mt-2">
                        {telemetryForm.cards?.[1]?.trend || '38 Laurels 2026'}
                      </div>
                    </div>

                    {/* Card 3 Preview */}
                    <div className="relative p-4 rounded-xl bg-gradient-to-b from-stone-900/90 to-stone-900/40 border border-stone-800/80 shadow-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-950/70 border border-cyan-500/30 text-cyan-400">
                          {telemetryForm.cards?.[2]?.badge || '7 DYNAMIC WINGS'}
                        </span>
                        <div className="w-7 h-7 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-cyan-400 flex items-center justify-center">
                          <Calendar className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-white tracking-tight">
                        {telemetryForm.cards?.[2]?.value || 0}
                        {telemetryForm.cards?.[2]?.suffix || '+'}
                      </div>
                      <div className="text-xs font-semibold text-stone-200 mt-1">
                        {telemetryForm.cards?.[2]?.label || 'Programs Conducted'}
                      </div>
                      <div className="text-[11px] text-cyan-400/90 font-mono mt-2">
                        {telemetryForm.cards?.[2]?.trend || 'Live Calendars'}
                      </div>
                    </div>

                    {/* Card 4 Preview */}
                    <div className="relative p-4 rounded-xl bg-gradient-to-b from-stone-900/90 to-stone-900/40 border border-stone-800/80 shadow-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-950/70 border border-purple-500/30 text-purple-300">
                          {telemetryForm.cards?.[3]?.badge || 'ESTD. 1994'}
                        </span>
                        <div className="w-7 h-7 rounded-lg bg-purple-950/60 border border-purple-500/40 text-purple-300 flex items-center justify-center">
                          <BookOpen className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-white tracking-tight">
                        {telemetryForm.cards?.[3]?.value || 0}
                        {telemetryForm.cards?.[3]?.suffix || ' Years'}
                      </div>
                      <div className="text-xs font-semibold text-stone-200 mt-1">
                        {telemetryForm.cards?.[3]?.label || 'Unbroken Student Legacy'}
                      </div>
                      <div className="text-[11px] text-purple-400/90 font-mono mt-2">
                        {telemetryForm.cards?.[3]?.trend || '32nd Cabinet'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Form customizer */}
              <form onSubmit={handleSaveTelemetry} className="space-y-6">
                {/* Global Status Bar Settings */}
                <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-stone-800">
                    <Tag className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                      Telemetry Header & Academic Session
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-300 mb-1">
                        Telemetry Title
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.title}
                        onChange={(e) =>
                          setTelemetryForm({ ...telemetryForm, title: e.target.value })
                        }
                        placeholder="Real-Time Union Telemetry"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-300 mb-1">
                        Academic Session Tag
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.academicSession}
                        onChange={(e) =>
                          setTelemetryForm({ ...telemetryForm, academicSession: e.target.value })
                        }
                        placeholder="Academic Session 2026–27"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-300 mb-1">
                        Right Hint / Guide Text
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.hintText}
                        onChange={(e) =>
                          setTelemetryForm({ ...telemetryForm, hintText: e.target.value })
                        }
                        placeholder="Click any card to explore section"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Individual 4 Bento Cards Editors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Card 1: Active Scholars */}
                  <div className="bg-stone-900 border border-emerald-900/40 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-950 border border-emerald-500/50 text-emerald-400 flex items-center justify-center">
                          <Users className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold font-mono text-emerald-400 uppercase tracking-wider">
                          Card 1: Scholars & Members
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                        Emerald Theme
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Counter Value (Number)
                        </label>
                        <input
                          type="number"
                          value={telemetryForm.cards?.[0]?.value ?? 15}
                          onChange={(e) =>
                            handleCardFieldChange(0, 'value', parseInt(e.target.value) || 0)
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Number Suffix
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[0]?.suffix ?? '+'}
                          onChange={(e) => handleCardFieldChange(0, 'suffix', e.target.value)}
                          placeholder="+"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Card Label
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[0]?.label ?? ''}
                        onChange={(e) => handleCardFieldChange(0, 'label', e.target.value)}
                        placeholder="Active Scholars & Members"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Badge Text (Pill)
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[0]?.badge ?? ''}
                          onChange={(e) => handleCardFieldChange(0, 'badge', e.target.value)}
                          placeholder="CAMPUS WIDE"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Trend / Subtext
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[0]?.trend ?? ''}
                          onChange={(e) => handleCardFieldChange(0, 'trend', e.target.value)}
                          placeholder="+14% Growth"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Section Navigation Link
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[0]?.targetSection ?? '#leadership'}
                        onChange={(e) => handleCardFieldChange(0, 'targetSection', e.target.value)}
                        placeholder="#leadership"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-300 focus:border-emerald-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* Card 2: Recognized Achievements */}
                  <div className="bg-stone-900 border border-amber-900/40 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-amber-950 border border-amber-500/50 text-amber-400 flex items-center justify-center">
                          <Trophy className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold font-mono text-amber-400 uppercase tracking-wider">
                          Card 2: Recognized Achievements
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                        Amber Theme
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Counter Value (Number)
                        </label>
                        <input
                          type="number"
                          value={telemetryForm.cards?.[1]?.value ?? 142}
                          onChange={(e) =>
                            handleCardFieldChange(1, 'value', parseInt(e.target.value) || 0)
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Number Suffix
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[1]?.suffix ?? '+'}
                          onChange={(e) => handleCardFieldChange(1, 'suffix', e.target.value)}
                          placeholder="+"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Card Label
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[1]?.label ?? ''}
                        onChange={(e) => handleCardFieldChange(1, 'label', e.target.value)}
                        placeholder="Recognized Achievements"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Badge Text (Pill)
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[1]?.badge ?? ''}
                          onChange={(e) => handleCardFieldChange(1, 'badge', e.target.value)}
                          placeholder="STATE & NATIONAL"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Trend / Subtext
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[1]?.trend ?? ''}
                          onChange={(e) => handleCardFieldChange(1, 'trend', e.target.value)}
                          placeholder="38 Laurels 2026"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Section Navigation Link
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[1]?.targetSection ?? '#rankings'}
                        onChange={(e) => handleCardFieldChange(1, 'targetSection', e.target.value)}
                        placeholder="#rankings"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-300 focus:border-amber-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* Card 3: Programs Conducted */}
                  <div className="bg-stone-900 border border-cyan-900/40 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-cyan-950 border border-cyan-500/50 text-cyan-400 flex items-center justify-center">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold font-mono text-cyan-400 uppercase tracking-wider">
                          Card 3: Programs Conducted
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                        Cyan Theme
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Counter Value (Number)
                        </label>
                        <input
                          type="number"
                          value={telemetryForm.cards?.[2]?.value ?? 310}
                          onChange={(e) =>
                            handleCardFieldChange(2, 'value', parseInt(e.target.value) || 0)
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Number Suffix
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[2]?.suffix ?? '+'}
                          onChange={(e) => handleCardFieldChange(2, 'suffix', e.target.value)}
                          placeholder="+"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Card Label
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[2]?.label ?? ''}
                        onChange={(e) => handleCardFieldChange(2, 'label', e.target.value)}
                        placeholder="Programs Conducted"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Badge Text (Pill)
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[2]?.badge ?? ''}
                          onChange={(e) => handleCardFieldChange(2, 'badge', e.target.value)}
                          placeholder="7 DYNAMIC WINGS"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Trend / Subtext
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[2]?.trend ?? ''}
                          onChange={(e) => handleCardFieldChange(2, 'trend', e.target.value)}
                          placeholder="Live Calendars"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Section Navigation Link
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[2]?.targetSection ?? '#programs'}
                        onChange={(e) => handleCardFieldChange(2, 'targetSection', e.target.value)}
                        placeholder="#programs"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-300 focus:border-cyan-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* Card 4: Unbroken Legacy */}
                  <div className="bg-stone-900 border border-purple-900/40 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-purple-950 border border-purple-500/50 text-purple-300 flex items-center justify-center">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold font-mono text-purple-300 uppercase tracking-wider">
                          Card 4: Unbroken Legacy
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">
                        Purple Theme
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Counter Value (Years)
                        </label>
                        <input
                          type="number"
                          value={telemetryForm.cards?.[3]?.value ?? 32}
                          onChange={(e) =>
                            handleCardFieldChange(3, 'value', parseInt(e.target.value) || 0)
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-purple-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Suffix Text
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[3]?.suffix ?? ' Years'}
                          onChange={(e) => handleCardFieldChange(3, 'suffix', e.target.value)}
                          placeholder=" Years"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-purple-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Card Label
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[3]?.label ?? ''}
                        onChange={(e) => handleCardFieldChange(3, 'label', e.target.value)}
                        placeholder="Unbroken Student Legacy"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-purple-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Badge Text (Pill)
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[3]?.badge ?? ''}
                          onChange={(e) => handleCardFieldChange(3, 'badge', e.target.value)}
                          placeholder="ESTD. 1994"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-purple-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                          Trend / Subtext
                        </label>
                        <input
                          type="text"
                          value={telemetryForm.cards?.[3]?.trend ?? ''}
                          onChange={(e) => handleCardFieldChange(3, 'trend', e.target.value)}
                          placeholder="32nd Cabinet"
                          className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-purple-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                        Section Navigation Link
                      </label>
                      <input
                        type="text"
                        value={telemetryForm.cards?.[3]?.targetSection ?? '#about'}
                        onChange={(e) => handleCardFieldChange(3, 'targetSection', e.target.value)}
                        placeholder="#about"
                        className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-300 focus:border-purple-500 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Save Action */}
                <div className="flex items-center justify-between p-4 bg-stone-900 border border-stone-800 rounded-2xl">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs text-stone-300">
                      Changes synchronize instantly to the homepage and persist in Supabase.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingTelemetry}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950 flex items-center gap-2 cursor-pointer transition-all"
                  >
                    {isSavingTelemetry ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{isSavingTelemetry ? 'Saving to Supabase...' : 'Save Telemetry Changes'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ================= TAB 2: ABOUT ================= */}
          {activeTab === 'about' && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h2 className="text-xl font-bold font-heading text-white">Manage About Section</h2>
                <p className="text-xs text-stone-400 mt-1">
                  Maintain Union Mission, Core Vision, Mandate, and Foundational Pillars.
                </p>
              </div>

              <form onSubmit={handleSaveAbout} className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    About ANJUMAN-E-HUDA Overview
                  </label>
                  <textarea
                    rows={4}
                    value={aboutForm.aboutText}
                    onChange={(e) => setAboutForm({ ...aboutForm, aboutText: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">Core Vision 2030</label>
                    <textarea
                      rows={3}
                      value={aboutForm.vision}
                      onChange={(e) => setAboutForm({ ...aboutForm, vision: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">Mandated Mission</label>
                    <textarea
                      rows={3}
                      value={aboutForm.mission}
                      onChange={(e) => setAboutForm({ ...aboutForm, mission: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950 flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save About Content</span>
                </button>
              </form>

              {/* Foundational Pillars Management (Add, Edit, Delete, Text Changes) */}
              <div className="p-6 bg-stone-900 border border-stone-800 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-stone-800">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
                      <span>The Foundational Pillars of the Union</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800">
                        {(database.pillars || []).length} Pillars
                      </span>
                    </h3>
                    <p className="text-stone-400 text-xs mt-0.5">
                      Add, edit, change text/motto, or delete pillars displayed in the About section on the front page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddPillar}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow self-start sm:self-auto cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add New Pillar</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {(database.pillars || []).map((p) => {
                    const colorBadge =
                      p.colorName === 'amber'
                        ? 'text-amber-400 bg-amber-950/40 border-amber-800/60'
                        : p.colorName === 'sky'
                        ? 'text-sky-400 bg-sky-950/40 border-sky-800/60'
                        : p.colorName === 'purple'
                        ? 'text-purple-400 bg-purple-950/40 border-purple-800/60'
                        : p.colorName === 'rose'
                        ? 'text-rose-400 bg-rose-950/40 border-rose-800/60'
                        : 'text-emerald-400 bg-emerald-950/40 border-emerald-800/60';

                    return (
                      <div
                        key={`about-pillar-${p.id}`}
                        className="p-4 rounded-xl bg-stone-950 border border-stone-800 text-xs flex flex-col justify-between group hover:border-stone-700 transition-all"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div>
                              <span className="font-bold text-sm text-emerald-400 font-heading block">
                                {p.name}
                              </span>
                              <span className="text-stone-400 text-[11px] font-mono">
                                {p.englishTitle}
                              </span>
                            </div>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${colorBadge}`}>
                              {p.colorName || 'emerald'}
                            </span>
                          </div>

                          <p className="text-stone-300 leading-relaxed text-xs mb-2">
                            {p.desc}
                          </p>

                          {p.arabicMotto && (
                            <div className="text-[11px] font-serif italic text-amber-300/80 mb-1 border-t border-stone-900 pt-1.5">
                              {p.arabicMotto}
                            </div>
                          )}
                          {p.arabicMeaning && (
                            <div className="text-[10px] text-stone-500 font-mono">
                              Meaning: {p.arabicMeaning}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 mt-2 border-t border-stone-900">
                          <button
                            type="button"
                            onClick={() => handleOpenEditPillar(p)}
                            className="px-2.5 py-1.5 rounded-lg text-stone-300 hover:text-emerald-400 bg-stone-900 hover:bg-stone-800 border border-stone-800 transition-colors flex items-center gap-1 cursor-pointer"
                            title="Edit this pillar"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-medium">Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePillar(p.id, p.name)}
                            className="px-2.5 py-1.5 rounded-lg text-stone-300 hover:text-red-400 bg-stone-900 hover:bg-stone-800 border border-stone-800 transition-colors flex items-center gap-1 cursor-pointer"
                            title="Delete this pillar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-medium">Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 3: UPDATES ================= */}
          {activeTab === 'updates' && (
            <div className="space-y-6 max-w-5xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold font-heading text-white">Manage Updates & Circulars</h2>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Issue circulars, gazettes, notices, and competition results.
                  </p>
                </div>
                <button
                  onClick={handleOpenAddAnn}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>Issue New Circular</span>
                </button>
              </div>

              <div className="space-y-3">
                {database.announcements.map((ann, idx) => {
                  const itemImg = ann.imageUrl || ann.fileUrl;
                  return (
                    <div
                      key={`admin-ann-${ann.id}-${idx}`}
                      className="p-4 bg-stone-900 border border-stone-800 rounded-xl flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        {itemImg && (
                          <div className="w-14 h-14 rounded-lg overflow-hidden bg-stone-950 border border-stone-800 shrink-0">
                            <img
                              src={itemImg}
                              alt={ann.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2 text-[10px] font-mono mb-1">
                            <span className="px-2 py-0.5 rounded bg-stone-950 text-amber-400 border border-stone-800 font-semibold">
                              {ann.category}
                            </span>
                            <span className="text-stone-400">{ann.date}</span>
                            {ann.isPinned && (
                              <span className="text-red-400 font-bold uppercase tracking-wider">PINNED</span>
                            )}
                            <span className="text-stone-500 uppercase">Urgency: {ann.urgency || 'Normal'}</span>
                          </div>
                          <h4 className="text-sm font-bold text-white">{ann.title}</h4>
                          <p className="text-xs text-stone-400 line-clamp-1">{ann.summary}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleOpenEditAnn(ann)}
                        className="p-2 text-stone-400 hover:text-emerald-400 rounded-lg hover:bg-stone-800 cursor-pointer"
                        title="Edit Circular"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          requestDelete({
                            title: 'Delete Circular',
                            message: `Are you sure you want to remove circular "${ann.title}"?`,
                            confirmLabel: 'Delete Notice',
                            onConfirm: async () => {
                              await deleteAnnouncement(ann.id);
                              showToast(`Announcement "${ann.title}" removed.`);
                            },
                          });
                        }}
                        className="p-2 text-stone-400 hover:text-red-400 rounded-lg hover:bg-stone-800 cursor-pointer"
                        title="Delete Circular"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {/* ================= TAB 3.5: SOCIAL MEDIA ================= */}
          {activeTab === 'social' && (
            <div className="space-y-6 max-w-5xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold font-heading text-white flex items-center gap-2">
                    <Share2 className="w-5 h-5 text-emerald-400" />
                    <span>Manage Social Media Channels</span>
                  </h2>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Configure official social media links, platforms, and icons displayed in the website footer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddSocial}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Social Channel</span>
                </button>
              </div>

              {/* Information Callout */}
              <div className="p-4 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl flex items-start gap-3 text-xs text-emerald-200">
                <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="text-white block mb-0.5">Live Sync with Contact Page, Site Footer & Supabase</strong>
                  Social handles configured here automatically appear as clickable brand icons on both the website Contact page and footer. Clicking an icon directly opens the saved link. Changes sync with Supabase under the <code className="px-1.5 py-0.5 bg-emerald-900/60 rounded text-emerald-300 font-mono">socialmedia</code> table.
                </div>
              </div>

              {/* List of Social Media Links */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(database.socialLinks || []).length === 0 ? (
                  <div className="col-span-full text-center py-12 bg-stone-900 border border-stone-800 rounded-2xl">
                    <Share2 className="w-10 h-10 mx-auto text-stone-600 mb-2" />
                    <p className="text-sm font-semibold text-stone-300">No social media channels added yet</p>
                    <p className="text-xs text-stone-500 mt-1">Click "Add Social Channel" to configure your first link.</p>
                  </div>
                ) : (
                  (database.socialLinks || []).map((link, idx) => {
                    const preset = PRESET_ICONS.find((p) => p.id === link.icon) || PRESET_ICONS[PRESET_ICONS.length - 1];
                    const isLive = link.isActive !== false;

                    return (
                      <div
                        key={`admin-soc-${link.id}-${idx}`}
                        className={`p-5 bg-stone-900 border rounded-2xl flex flex-col justify-between gap-4 transition-all ${
                          isLive ? 'border-stone-800 hover:border-emerald-500/40' : 'border-stone-800/60 opacity-60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${preset.color} shadow-sm`}>
                              {renderPlatformIcon(link.icon, "w-5 h-5")}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-white">{link.platform}</h4>
                                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                                  isLive
                                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                    : 'bg-stone-950 text-stone-400 border-stone-800'
                                }`}>
                                  {isLive ? 'Active on Contact & Footer' : 'Hidden'}
                                </span>
                              </div>
                              <a
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-stone-400 hover:text-emerald-400 flex items-center gap-1 mt-1 truncate max-w-xs transition-colors"
                              >
                                <span className="truncate">{link.url}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            </div>
                          </div>

                          <span className="text-[10px] font-mono text-stone-500 px-2 py-1 rounded bg-stone-950 border border-stone-800">
                            #{link.displayOrder ?? idx + 1}
                          </span>
                        </div>

                        <div className="pt-3 border-t border-stone-800/80 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await updateSocialLink(link.id, { isActive: !isLive });
                              if (!ok) {
                                showToast(getLastError() || `Failed to update "${link.platform}".`, 'error');
                                return;
                              }
                              showToast(`"${link.platform}" is now ${!isLive ? 'visible' : 'hidden'}.`);
                            }}
                            className={`text-xs font-medium cursor-pointer transition-colors ${
                              isLive ? 'text-stone-400 hover:text-stone-200' : 'text-emerald-400 hover:text-emerald-300'
                            }`}
                          >
                            {isLive ? 'Disable (Hide)' : 'Enable (Show)'}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditSocial(link)}
                              className="p-2 text-stone-400 hover:text-emerald-400 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
                              title="Edit Social Channel"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                requestDelete({
                                  title: 'Delete Social Channel',
                                  message: `Are you sure you want to remove "${link.platform}" (${link.url}) from social media handles?`,
                                  confirmLabel: 'Delete Channel',
                                  onConfirm: async () => {
                                    const ok = await deleteSocialLink(link.id);
                                    if (!ok) {
                                      showToast(getLastError() || `Failed to delete "${link.platform}".`, 'error');
                                      return;
                                    }
                                    showToast(`Social handle "${link.platform}" deleted.`);
                                  },
                                });
                              }}
                              className="p-2 text-stone-400 hover:text-red-400 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
                              title="Delete Social Channel"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 4: LEADERSHIP ================= */}
          {activeTab === 'leadership' && (
            <div className="space-y-8 max-w-6xl">
              {/* Top Sub-Header & Sub-Column Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-stone-900 border border-stone-800">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-mono font-bold uppercase">
                      Leadership Directorate
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold font-heading text-white">
                    Leadership & Off-Campus Governance
                  </h2>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Manage Central Cabinet leaders and the dedicated NIICS In-Charge supervisory role.
                  </p>
                </div>

                {/* Sub-Column Tabs */}
                <div className="flex items-center gap-1.5 p-1 bg-stone-950 rounded-xl border border-stone-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLeadershipSubTab('cabinet')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                      leadershipSubTab === 'cabinet'
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Central Cabinet ({database.leaders.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeadershipSubTab('niics')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                      leadershipSubTab === 'niics'
                        ? 'bg-amber-500 text-stone-950 font-bold shadow'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 text-stone-950" />
                    <span>NIICS In-Charge ({(database.niicsInCharge || []).length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeadershipSubTab('posters')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                      leadershipSubTab === 'posters'
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Core Committee Posters ({(database.coreCommitteePosters || []).length})</span>
                  </button>
                </div>
              </div>

              {isSupabaseConfigured && !hasSupabaseSession && (
                <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-500/40 text-amber-100 text-xs flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-300">
                      Supabase Admin Session Not Active (Local Fallback Mode)
                    </p>
                    <p className="text-amber-100/90 leading-relaxed">
                      You are logged in locally without a verified Supabase Auth session. Saving leaders, NIICS In-Charge, posters, or uploading images to Supabase will be blocked by RLS policies until you sign in with your Supabase Admin email and password.
                    </p>
                  </div>
                </div>
              )}

              {/* ================= COLUMN 1: CENTRAL CABINET LEADERS ================= */}
              {(leadershipSubTab === 'cabinet') && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-emerald-400" />
                        <span>Central Cabinet Members</span>
                      </h3>
                      <p className="text-xs text-stone-400">
                        President, General Secretary, Treasurer, and Vice President office-bearers.
                      </p>
                    </div>
                    <button
                      onClick={handleOpenAddLeader}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Cabinet Leader</span>
                    </button>
                  </div>

                  {/* Ordering explanation header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-stone-950/80 rounded-xl border border-stone-800 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-stone-400 font-mono text-[11px] uppercase">Hierarchy Ordering:</span>
                      <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono font-bold text-[11px] border border-amber-500/30 flex items-center gap-1">
                        <Hash className="w-3 h-3 text-amber-400" />
                        <span>Position-Wise Sequence (#1, #2, #3...)</span>
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400">
                      Use the position buttons (▲/▼) or Edit to change duty & post rank on website.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...database.leaders]
                      .sort((a, b) => {
                        if (a.tenure !== b.tenure) return b.tenure.localeCompare(a.tenure);
                        const orderA = typeof a.order === 'number' && !isNaN(a.order) ? a.order : 999;
                        const orderB = typeof b.order === 'number' && !isNaN(b.order) ? b.order : 999;
                        return orderA - orderB;
                      })
                      .map((leader, idx) => (
                      <div
                        key={`admin-ldr-${leader.id}-${idx}`}
                        className="p-4 bg-stone-900 border border-stone-800 hover:border-emerald-500/40 rounded-xl flex flex-col justify-between transition-all"
                      >
                        <div>
                          <div className="flex items-start gap-3 mb-3">
                            <div className="relative shrink-0">
                              {leader.photo ? (
                                <img
                                  src={leader.photo}
                                  alt={leader.name}
                                  className="w-16 h-16 rounded-xl object-cover border border-stone-700 shrink-0"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-xl bg-stone-950 border border-stone-700 shrink-0 flex items-center justify-center text-stone-500">
                                  <User className="w-7 h-7" />
                                </div>
                              )}
                              <span
                                className="absolute -top-1.5 -left-1.5 bg-amber-400 text-stone-950 text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded shadow"
                                title={`Duty Position #${leader.order ?? (idx + 1)}`}
                              >
                                #{leader.order ?? (idx + 1)}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                                  {leader.role}
                                </span>
                                <span className="text-[10px] text-amber-400 font-mono px-1.5 py-0.5 rounded bg-stone-950 border border-stone-800">
                                  {leader.tenure}
                                </span>
                              </div>
                              <h4 className="text-sm font-bold text-white mt-1 truncate" title={leader.name}>{leader.name}</h4>
                              <div className="flex items-center gap-1 mt-1 text-[11px] font-mono text-stone-400">
                                <span>Duty Rank:</span>
                                <strong className="text-amber-300 font-bold">#{leader.order ?? '-'}</strong>
                              </div>
                            </div>
                          </div>
                          <p className="text-xs text-stone-400 line-clamp-2">{leader.department}</p>
                        </div>

                        <div className="pt-3 mt-3 border-t border-stone-800 flex items-center justify-between gap-2">
                          {/* Quick Position Step Buttons */}
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-mono text-stone-500 mr-1">Position:</span>
                            <button
                              type="button"
                              disabled={(leader.order ?? 1) <= 1}
                              onClick={() => handleQuickUpdateLeaderOrder(leader, Math.max(1, (leader.order ?? (idx + 1)) - 1))}
                              className="p-1 rounded bg-stone-800 hover:bg-stone-700 disabled:opacity-30 disabled:hover:bg-stone-800 text-stone-300 hover:text-white transition-colors"
                              title="Move Up in sequence (e.g. #2 -> #1)"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-mono font-bold text-amber-300 px-1.5 py-0.5 rounded bg-stone-950 border border-stone-800 min-w-[28px] text-center">
                              {leader.order ?? (idx + 1)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuickUpdateLeaderOrder(leader, (leader.order ?? (idx + 1)) + 1)}
                              className="p-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors"
                              title="Move Down in sequence (e.g. #1 -> #2)"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditLeader(leader)}
                              className="p-1.5 text-stone-300 hover:text-emerald-400 rounded-lg hover:bg-stone-800 cursor-pointer transition-colors"
                              title="Edit Leader & Position"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                requestDelete({
                                  title: 'Remove Central Cabinet Leader',
                                  message: `Are you sure you want to remove "${leader.name}" (${leader.role}) from the Central Cabinet?`,
                                  confirmLabel: 'Delete Leader',
                                  onConfirm: async () => {
                                    await deleteLeader(leader.id);
                                    showToast(`Leader "${leader.name}" deleted.`);
                                  },
                                });
                              }}
                              className="p-1.5 text-stone-300 hover:text-red-400 rounded-lg hover:bg-stone-800 cursor-pointer transition-colors"
                              title="Delete Leader"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ================= COLUMN 2: NIICS IN-CHARGE SECTION ================= */}
              {(leadershipSubTab === 'niics') && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <Crown className="w-4 h-4 text-amber-400" />
                        <span>NIICS In-Charge Directorate (Off-Campus Supervisors)</span>
                      </h3>
                      <p className="text-xs text-stone-400">
                        Supervising authority for all 6 Off-Campuses: Chemmad, Hangal, Punganur, Maharashtra, Assam, West Bengal.
                      </p>
                    </div>
                    <button
                      onClick={handleOpenAddNIICS}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer shadow"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add NIICS In-Charge</span>
                    </button>
                  </div>

                  {(!database.niicsInCharge || database.niicsInCharge.length === 0) ? (
                    <div className="p-8 rounded-2xl bg-stone-900 border border-stone-800 text-center space-y-3">
                      <Crown className="w-10 h-10 text-amber-400 mx-auto opacity-70" />
                      <p className="text-sm text-stone-300">No NIICS In-Charge records found.</p>
                      <button
                        onClick={handleOpenAddNIICS}
                        className="px-4 py-2 bg-amber-500 text-stone-950 font-bold rounded-xl text-xs cursor-pointer"
                      >
                        Add Central NIICS In-Charge
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6">
                      {database.niicsInCharge.map((item, idx) => (
                        <div
                          key={`admin-niics-${item.id}-${idx}`}
                          className="p-6 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950/20 border-2 border-amber-500/40 rounded-2xl flex flex-col md:flex-row gap-6 justify-between items-start"
                        >
                          <div className="flex flex-col sm:flex-row items-start gap-4 flex-1">
                            {item.photo ? (
                              <img
                                src={item.photo}
                                alt={item.name}
                                className="w-24 h-28 rounded-xl object-cover border-2 border-amber-500/40 shadow-lg shrink-0"
                              />
                            ) : (
                              <div className="w-24 h-28 rounded-xl bg-stone-950 border-2 border-amber-500/40 shadow-lg shrink-0 flex items-center justify-center text-amber-500/60">
                                <User className="w-10 h-10" />
                              </div>
                            )}
                            <div className="space-y-2 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-500/40 text-xs font-mono font-bold">
                                  {item.designation}
                                </span>
                                <span className="text-xs font-mono text-stone-400">
                                  Tenure: <strong className="text-white">{item.tenure}</strong>
                                </span>
                              </div>

                              <h4 className="text-lg font-bold text-white font-heading">{item.name}</h4>
                              <p className="text-xs text-stone-300 flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span>{item.department}</span>
                              </p>

                              {/* Supervised Campuses */}
                              <div className="pt-2">
                                <span className="text-[10px] uppercase font-mono text-emerald-400 block mb-1">
                                  Supervised Off-Campuses ({item.campuses?.length || 6}):
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {(item.campuses || [
                                    'DH NIICS Chemmad',
                                    'DH NIICS Hangal',
                                    'DH NIICS Punganur',
                                    'DH NIICS Maharashtra',
                                    'DH NIICS Assam',
                                    'DH NIICS West Bengal',
                                  ]).map((c, cIdx) => (
                                    <span
                                      key={`admin-camp-${cIdx}`}
                                      className="px-2 py-0.5 rounded bg-stone-950 border border-stone-800 text-[11px] text-stone-300"
                                    >
                                      • {c}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {item.quote && (
                                <p className="text-xs italic text-stone-300 font-serif border-l-2 border-amber-400 pl-3 py-0.5 mt-2">
                                  "{item.quote}"
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-4 text-xs text-stone-400 pt-1">
                                {item.email && (
                                  <span className="flex items-center gap-1">
                                    <Mail className="w-3.5 h-3.5 text-emerald-400" />
                                    {item.email}
                                  </span>
                                )}
                                {item.phone && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="w-3.5 h-3.5 text-amber-400" />
                                    {item.phone}
                                  </span>
                                )}
                                {item.officeLocation && (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-stone-500" />
                                    {item.officeLocation}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-2 self-end md:self-start pt-2 md:pt-0">
                            <button
                              onClick={() => handleOpenEditNIICS(item)}
                              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-stone-700"
                              title="Edit NIICS In-Charge"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => {
                                requestDelete({
                                  title: 'Remove NIICS In-Charge',
                                  message: `Are you sure you want to remove NIICS In-Charge "${item.name}"?`,
                                  confirmLabel: 'Delete In-Charge',
                                  onConfirm: async () => {
                                    await deleteNIICSInCharge(item.id);
                                    showToast(`NIICS In-Charge "${item.name}" deleted.`);
                                  },
                                });
                              }}
                              className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900 text-red-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-red-800/60"
                              title="Delete NIICS In-Charge"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ================= COLUMN 3: CORE COMMITTEE A4 POSTERS ================= */}
              {(leadershipSubTab === 'posters') && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-stone-900 border border-stone-800">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400" />
                        <span>Core Committee Posters (A4 Format)</span>
                      </h3>
                      <p className="text-xs text-stone-400 mt-1">
                        Year-wise official A4 Core Committee posters published for student view and archive inspection.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSqlModal(true)}
                        className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-stone-700 transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5 text-amber-400" />
                        <span>Supabase SQL Script</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenAddPoster}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Upload Core Committee Poster</span>
                      </button>
                    </div>
                  </div>

                  {/* Grid of Year-wise Posters */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {(database.coreCommitteePosters || []).map((poster: CoreCommitteePoster, idx: number) => (
                      <div
                        key={`admin-ccp-${poster.id}-${idx}`}
                        className="p-5 bg-stone-900 border border-stone-800 rounded-2xl flex flex-col justify-between group hover:border-emerald-500/40 transition-all shadow-lg"
                      >
                        <div>
                          {/* A4 Preview Thumbnail */}
                          <div className="relative w-full aspect-[1/1.414] rounded-xl overflow-hidden bg-stone-950 border border-stone-800 mb-4 shadow-inner flex items-center justify-center">
                            {poster.posterUrl ? (
                              <img
                                src={poster.posterUrl}
                                alt={poster.title || `Core Committee ${poster.tenure}`}
                                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <FileText className="w-12 h-12 text-stone-600" />
                            )}
                            <div className="absolute top-2.5 left-2.5">
                              <span className="bg-stone-950/90 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold px-2.5 py-1 rounded-md shadow">
                                {poster.tenure}
                              </span>
                            </div>
                            <div className="absolute top-2.5 right-2.5">
                              <span className="bg-amber-950/90 text-amber-300 border border-amber-500/40 text-[9px] font-mono font-bold px-2 py-0.5 rounded shadow">
                                A4 RATIO
                              </span>
                            </div>
                          </div>

                          <h4 className="text-base font-bold text-white leading-snug">
                            {poster.title || `Core Committee Poster (${poster.tenure})`}
                          </h4>
                          {poster.description && (
                            <p className="text-xs text-stone-400 mt-1.5 line-clamp-2 leading-relaxed">
                              {poster.description}
                            </p>
                          )}
                          {poster.uploadedAt && (
                            <span className="text-[10px] font-mono text-stone-500 block mt-2">
                              Published: {new Date(poster.uploadedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        <div className="pt-4 mt-4 border-t border-stone-800 flex items-center justify-between gap-2">
                          <a
                            href={poster.posterUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 bg-stone-950 hover:bg-stone-800 text-stone-300 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border border-stone-800"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>View HD</span>
                          </a>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditPoster(poster)}
                              className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                requestDelete({
                                  title: `Delete Core Committee Poster (${poster.tenure})`,
                                  message: `Are you sure you want to delete the Core Committee poster for academic tenure "${poster.tenure}"?`,
                                  confirmLabel: 'Delete Poster',
                                  onConfirm: async () => {
                                    const ok = await deleteCoreCommitteePoster(poster.id, poster.posterUrl);
                                    if (!ok) {
                                      showToast(getLastError() || `Failed to delete Core Committee poster for ${poster.tenure}.`, 'error');
                                      return;
                                    }
                                    showToast(`Core Committee poster for ${poster.tenure} deleted.`);
                                  },
                                });
                              }}
                              className="px-2.5 py-1.5 bg-red-950/60 hover:bg-red-900 text-red-300 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer border border-red-800/60 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 5: PARTICIPANTS (WINGS & CONDUCTED PROGRAMS) ================= */}
          {activeTab === 'participants' && (() => {
            const allWPs: WingProgram[] = database.wingPrograms || [];

            const distinctYears = Array.from(new Set(allWPs.map((p) => p.academicYear).filter(Boolean))).sort().reverse();
            if (distinctYears.length === 0) distinctYears.push('2026-27');

            const allMonthsList = [
              'January', 'February', 'March', 'April', 'May', 'June',
              'July', 'August', 'September', 'October', 'November', 'December'
            ];

            const filteredAdminWPs = allWPs.filter((p) => {
              const matchesWing = adminWingFilter === 'All' || p.wingId === adminWingFilter;
              const matchesYear = adminWingYearFilter === 'All' || p.academicYear === adminWingYearFilter;
              const matchesMonth = adminWingMonthFilter === 'All' || p.month?.toLowerCase() === adminWingMonthFilter.toLowerCase();
              const matchesSearch =
                !adminWingSearch ||
                p.title.toLowerCase().includes(adminWingSearch.toLowerCase()) ||
                p.targetClass.toLowerCase().includes(adminWingSearch.toLowerCase()) ||
                (p.venue && p.venue.toLowerCase().includes(adminWingSearch.toLowerCase())) ||
                (p.description && p.description.toLowerCase().includes(adminWingSearch.toLowerCase()));

              return matchesWing && matchesYear && matchesMonth && matchesSearch;
            });

            return (
              <div className="space-y-6 max-w-5xl">
                {/* Header & Sub-Tabs Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold font-heading text-white flex items-center gap-2">
                      <Users className="w-5 h-5 text-emerald-400" />
                      <span>Specialized Wings & Conducted Programs</span>
                    </h2>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Maintain operational wings, committee leadership, and historical class program ledgers.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenAddCoreCommitteeProgram()}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-stone-950 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-950/40 transition-transform active:scale-95"
                    >
                      <Crown className="w-4 h-4 text-stone-950" />
                      <span>Upload Core Committee Program</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAddWingProgram()}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Record Wing Program</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenBulkPrograms('core-committee', 'excel')}
                      className="px-4 py-2 bg-emerald-950/90 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/50 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                      <span>Excel Bulk Upload</span>
                    </button>
                    {wingSubTab === 'wings' && (
                      <button
                        type="button"
                        onClick={() => setIsAddWingModalOpen(true)}
                        className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-stone-700 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add New Wing</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub-Tab Navigation Bar */}
                <div className="flex flex-wrap items-center gap-2 bg-stone-900 p-1.5 rounded-2xl border border-stone-800">
                  <button
                    type="button"
                    onClick={() => setWingSubTab('wings')}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      wingSubTab === 'wings'
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Wings & Portfolios ({database.wings.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWingSubTab('programs')}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      wingSubTab === 'programs'
                        ? 'bg-amber-400 text-stone-950 font-extrabold shadow'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Conducted Programs & Class Archives ({allWPs.length})</span>
                  </button>
                </div>

                {/* ================= SUB-TAB 1: WINGS & PORTFOLIOS ================= */}
                {wingSubTab === 'wings' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Special Highlighted Card: Core Committee Apex Executive */}
                    {(() => {
                      const coreWing =
                        database.wings.find((w) => w.id === 'core-committee') || defaultCoreCommitteeWing;
                      const coreProgramsCount = allWPs.filter(
                        (wp) => wp.wingId === 'core-committee' || wp.wingName?.toLowerCase() === 'core committee'
                      ).length;

                      const presidentPhoto =
                        coreWing.chairman?.photo || coreWing.chairmanPhoto || coreWing.manager?.photo || '';
                      const genSecPhoto =
                        coreWing.convener?.photo || coreWing.convenerPhoto || '';

                      return (
                        <div className="p-5 bg-gradient-to-br from-amber-950/40 via-stone-900 to-stone-950 border-2 border-amber-500/50 rounded-2xl flex flex-col justify-between space-y-4 shadow-xl shadow-amber-950/20 md:col-span-2 relative overflow-hidden">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-mono font-black flex items-center gap-1.5">
                                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                                  APEX EXECUTIVE COUNCIL • 2026-27
                                </span>
                                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-mono font-bold">
                                  Central Markazi Majlis
                                </span>
                              </div>
                              <span className="text-xs text-amber-300 font-mono px-2.5 py-1 rounded-lg bg-stone-950 border border-amber-500/40 font-extrabold flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                                {coreProgramsCount} Core Committee Programs Logged
                              </span>
                            </div>

                            <h4 className="text-base sm:text-lg font-black text-amber-200 flex items-center gap-2">
                              <span>Core Committee (Markazi Majlis-e-Amila)</span>
                            </h4>
                            <p className="text-xs text-stone-300 leading-relaxed max-w-3xl">
                              Supreme collegiate council governing campus-wide presidential colloquiums, grand annual conventions, central assemblies, and core initiatives. Highlighted directly as the apex column on the portal.
                            </p>

                            {/* Core Committee Leadership Photos & Direct Change Option */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                              {/* 1. Central President Card */}
                              <div className="p-3 bg-stone-950/90 rounded-xl border border-amber-500/40 flex items-center gap-3 relative group">
                                <div className="w-14 h-18 sm:w-16 sm:h-20 rounded-xl bg-stone-900 border-2 border-amber-500/50 overflow-hidden shrink-0 flex items-center justify-center shadow-md relative group/photo">
                                  {presidentPhoto ? (
                                    <img
                                      src={presidentPhoto}
                                      alt="Central President"
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <Crown className="w-6 h-6 text-amber-500/50" />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(coreWing, 'chairman')}
                                    title="Click to Change President Photo"
                                    className="absolute inset-0 bg-black/75 opacity-0 group-hover/photo:opacity-100 flex flex-col items-center justify-center text-white text-[9px] font-bold transition-opacity cursor-pointer p-1 text-center"
                                  >
                                    <Camera className="w-4 h-4 text-amber-400 mb-0.5" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[10px] font-mono text-amber-400 font-bold block mb-1">
                                    CENTRAL PRESIDENT
                                  </span>
                                  <span className="font-semibold text-white truncate block text-sm">
                                    {coreWing.chairman?.name || coreWing.manager?.name || 'Sayyid Muhammad Hashir'}
                                  </span>
                                  <span className="text-[11px] text-stone-400 truncate block mt-0.5">
                                    {coreWing.chairman?.contact || 'president@anjuman.edu'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(coreWing, 'chairman')}
                                    className="mt-2 text-[10px] font-semibold text-amber-300 hover:text-amber-200 bg-amber-950/70 hover:bg-amber-900/80 border border-amber-700/60 px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors w-fit"
                                  >
                                    <Camera className="w-3 h-3 text-amber-400" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                              </div>

                              {/* 2. General Secretary Card */}
                              <div className="p-3 bg-stone-950/90 rounded-xl border border-amber-500/40 flex items-center gap-3 relative group">
                                <div className="w-14 h-18 sm:w-16 sm:h-20 rounded-xl bg-stone-900 border-2 border-amber-500/30 overflow-hidden shrink-0 flex items-center justify-center shadow-md relative group/photo">
                                  {genSecPhoto ? (
                                    <img
                                      src={genSecPhoto}
                                      alt="General Secretary"
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <User className="w-6 h-6 text-stone-500" />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(coreWing, 'convener')}
                                    title="Click to Change General Secretary Photo"
                                    className="absolute inset-0 bg-black/75 opacity-0 group-hover/photo:opacity-100 flex flex-col items-center justify-center text-white text-[9px] font-bold transition-opacity cursor-pointer p-1 text-center"
                                  >
                                    <Camera className="w-4 h-4 text-amber-400 mb-0.5" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[10px] font-mono text-stone-300 font-bold block mb-1">
                                    GENERAL SECRETARY
                                  </span>
                                  <span className="font-semibold text-white truncate block text-sm">
                                    {coreWing.convener?.name || 'Ahmad Abdullah Misbahi'}
                                  </span>
                                  <span className="text-[11px] text-stone-400 truncate block mt-0.5">
                                    {coreWing.convener?.contact || 'gensec@anjuman.edu'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(coreWing, 'convener')}
                                    className="mt-2 text-[10px] font-semibold text-stone-200 hover:text-white bg-stone-800 hover:bg-stone-700 border border-stone-600 px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors w-fit"
                                  >
                                    <Camera className="w-3 h-3 text-stone-300" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-amber-500/20">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleOpenAddCoreCommitteeProgram()}
                                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-stone-950 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-950/40 transition-transform active:scale-95"
                              >
                                <Crown className="w-4 h-4 text-stone-950" />
                                <span>+ Upload Core Committee Program</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenBulkPrograms('core-committee', 'excel')}
                                className="px-3.5 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 text-xs font-bold border border-emerald-500/40 flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Excel Bulk Upload</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setAdminWingFilter('core-committee');
                                  setWingSubTab('programs');
                                }}
                                className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold border border-stone-700 flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                                <span>View Core Programs ({coreProgramsCount})</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditWing(coreWing)}
                                className="px-3 py-2 rounded-xl bg-amber-950/60 hover:bg-amber-900 text-amber-200 text-xs font-semibold border border-amber-600/50 flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Edit Committee Details</span>
                              </button>
                            </div>

                            <span className="text-[11px] text-amber-400/90 font-mono font-medium">
                              ★ Highlighted in dedicated Core Committee column on website
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {database.wings.filter((w) => w.id !== 'core-committee' && w.id !== 'wing-iic' && !(w.name && w.name.includes('Islamic Information Centre')) && !(w.id?.startsWith('wing-') && !w.id.startsWith('wing_'))).map((wing, idx) => {
                      const countForThisWing = allWPs.filter(
                        (wp) => wp.wingId === wing.id || wp.wingName?.toLowerCase() === wing.name.toLowerCase()
                      ).length;

                      const chairmanPhoto = wing.chairman?.photo || wing.chairmanPhoto || wing.manager?.photo || '';
                      const convenerPhoto = wing.convener?.photo || wing.convenerPhoto || '';

                      return (
                        <div
                          key={`admin-wing-${wing.id}-${idx}`}
                          className="p-5 bg-stone-900 border border-stone-800 rounded-2xl flex flex-col justify-between space-y-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-mono font-bold">
                                {wing.status} • {wing.currentTenure}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] text-amber-300 font-mono px-2 py-0.5 rounded bg-stone-950 border border-stone-800 font-bold">
                                  {countForThisWing} Programs Logged
                                </span>
                              </div>
                            </div>
                            <h4 className="text-base font-bold text-white">{wing.name}</h4>
                            <p className="text-xs text-stone-400 leading-relaxed line-clamp-2">
                              {wing.description}
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                              {/* CHAIRMAN CARD WITH DIRECT PHOTO CHANGE OPTION */}
                              <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 flex items-center gap-3 relative group">
                                <div className="w-14 h-18 sm:w-16 sm:h-20 rounded-xl bg-stone-900 border-2 border-emerald-500/40 overflow-hidden shrink-0 flex items-center justify-center shadow-md relative group/photo">
                                  {chairmanPhoto ? (
                                    <img
                                      src={chairmanPhoto}
                                      alt="Chairman"
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <User className="w-6 h-6 text-emerald-500/50" />
                                  )}
                                  {/* Quick Hover Overlay to change photo */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(wing, 'chairman')}
                                    title="Click to Change Chairman Photo in Supabase"
                                    className="absolute inset-0 bg-black/75 opacity-0 group-hover/photo:opacity-100 flex flex-col items-center justify-center text-white text-[9px] font-bold transition-opacity cursor-pointer p-1 text-center"
                                  >
                                    <Camera className="w-4 h-4 text-emerald-400 mb-0.5" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[10px] font-mono text-emerald-400 font-bold block mb-1">CHAIRMAN</span>
                                  <span
                                    className="font-semibold text-white break-words line-clamp-2 block text-xs sm:text-[13px] leading-tight"
                                    title={wing.chairman?.name || wing.manager?.name || 'Not assigned'}
                                  >
                                    {wing.chairman?.name || wing.manager?.name || 'Not assigned'}
                                  </span>
                                  <span className="text-[11px] text-stone-400 truncate block mt-0.5">
                                    {wing.chairman?.contact || wing.manager?.contact || 'chairman@anjuman.edu'}
                                  </span>
                                  {/* Direct Change Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(wing, 'chairman')}
                                    className="mt-2 text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-700/60 px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors w-fit"
                                    title="Replace Chairman Photo URL in Supabase"
                                  >
                                    <Camera className="w-3 h-3 text-emerald-400" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                              </div>

                              {/* CONVENER CARD WITH DIRECT PHOTO CHANGE OPTION */}
                              <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 flex items-center gap-3 relative group">
                                <div className="w-14 h-18 sm:w-16 sm:h-20 rounded-xl bg-stone-900 border-2 border-amber-500/40 overflow-hidden shrink-0 flex items-center justify-center shadow-md relative group/photo">
                                  {convenerPhoto ? (
                                    <img
                                      src={convenerPhoto}
                                      alt="Convener"
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <UserCheck className="w-6 h-6 text-amber-500/50" />
                                  )}
                                  {/* Quick Hover Overlay to change photo */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(wing, 'convener')}
                                    title="Click to Change Convener Photo"
                                    className="absolute inset-0 bg-black/75 opacity-0 group-hover/photo:opacity-100 flex flex-col items-center justify-center text-white text-[9px] font-bold transition-opacity cursor-pointer p-1 text-center"
                                  >
                                    <Camera className="w-4 h-4 text-amber-400 mb-0.5" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[10px] font-mono text-amber-400 font-bold block mb-1">CONVENER</span>
                                  <span
                                    className="font-semibold text-white break-words line-clamp-2 block text-xs sm:text-[13px] leading-tight"
                                    title={typeof wing.convener === 'object' ? wing.convener?.name : (wing.convener || 'Not assigned')}
                                  >
                                    {typeof wing.convener === 'object' ? wing.convener?.name : (wing.convener || 'Not assigned')}
                                  </span>
                                  <span className="text-[11px] text-stone-400 truncate block mt-0.5">
                                    {wing.convener?.contact || 'convener@anjuman.edu'}
                                  </span>
                                  {/* Direct Change Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenChangeLeaderPhoto(wing, 'convener')}
                                    className="mt-2 text-[10px] font-semibold text-amber-400 hover:text-amber-300 bg-amber-950/70 hover:bg-amber-900/80 border border-amber-700/60 px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors w-fit"
                                    title="Replace Convener Photo"
                                  >
                                    <Camera className="w-3 h-3 text-amber-400" />
                                    <span>Change Photo</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-800">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenAddWingProgram(wing.id)}
                                className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30 flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>+ Record Program</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdminWingFilter(wing.id);
                                  setWingSubTab('programs');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-mono cursor-pointer transition-colors"
                              >
                                View ({countForThisWing})
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  requestDelete({
                                    title: 'Delete Specialized Wing',
                                    message: `Are you sure you want to delete the "${wing.name}" (${wing.shortName}) portfolio?`,
                                    confirmLabel: 'Delete Wing',
                                    onConfirm: async () => {
                                      await deleteWing(wing.id);
                                      showToast(`Wing "${wing.name}" deleted.`);
                                    },
                                  });
                                }}
                                className="p-1.5 text-stone-400 hover:text-red-400 rounded-lg hover:bg-stone-800 cursor-pointer transition-colors"
                                title="Delete Wing"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleOpenEditWing(wing)}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Edit Wing</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ================= SUB-TAB 2: CONDUCTED PROGRAMS & CLASS ARCHIVES ================= */}
                {wingSubTab === 'programs' && (
                  <div className="space-y-4">
                    {/* Filter Controls Bar */}
                    <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                        {/* Wing Selector */}
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">
                            Filter by Wing:
                          </label>
                          <select
                            value={adminWingFilter}
                            onChange={(e) => setAdminWingFilter(e.target.value)}
                            className="w-full bg-stone-950 border border-stone-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                          >
                            <option value="All">All Wings & Core Committee</option>
                            <option value="core-committee">★ Core Committee (Apex Executive)</option>
                            {database.wings.map((w) => (
                              <option key={`flt-w-${w.id}`} value={w.id}>
                                {w.name} ({w.shortName})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Academic Year Selector */}
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">
                            Academic Year:
                          </label>
                          <select
                            value={adminWingYearFilter}
                            onChange={(e) => setAdminWingYearFilter(e.target.value)}
                            className="w-full bg-stone-950 border border-stone-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none font-mono"
                          >
                            <option value="All">All Academic Years</option>
                            {distinctYears.map((yr) => (
                              <option key={`flt-yr-${yr}`} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Month Selector */}
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">
                            Month:
                          </label>
                          <select
                            value={adminWingMonthFilter}
                            onChange={(e) => setAdminWingMonthFilter(e.target.value)}
                            className="w-full bg-stone-950 border border-stone-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                          >
                            <option value="All">All Months</option>
                            {allMonthsList.map((m) => (
                              <option key={`flt-m-${m}`} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Search Input */}
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">
                            Search Program / Class:
                          </label>
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                            <input
                              type="text"
                              value={adminWingSearch}
                              onChange={(e) => setAdminWingSearch(e.target.value)}
                              placeholder="Title or target class..."
                              className="w-full bg-stone-950 border border-stone-700 rounded-xl pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-stone-500 focus:border-emerald-500 focus:outline-none font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-stone-800 text-[11px] font-mono text-stone-400">
                        <span>
                          Showing <strong>{filteredAdminWPs.length}</strong> of <strong>{allWPs.length}</strong> recorded wing programs
                        </span>
                        {(adminWingFilter !== 'All' || adminWingYearFilter !== 'All' || adminWingMonthFilter !== 'All' || adminWingSearch) && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdminWingFilter('All');
                              setAdminWingYearFilter('All');
                              setAdminWingMonthFilter('All');
                              setAdminWingSearch('');
                            }}
                            className="text-amber-400 hover:text-amber-300 underline cursor-pointer"
                          >
                            Clear Filters
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Programs Grid / List */}
                    {filteredAdminWPs.length > 0 ? (
                      <div className="space-y-3">
                        {filteredAdminWPs.map((prog, pIdx) => {
                          const wingObj = database.wings.find((w) => w.id === prog.wingId);

                          return (
                            <div
                              key={`admin-wp-${prog.id}-${pIdx}`}
                              className="p-4 bg-stone-900 border border-stone-800 hover:border-emerald-500/40 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                            >
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                                    {wingObj?.shortName || 'WING'}: {prog.wingName || wingObj?.name || 'Assigned Wing'}
                                  </span>
                                  <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-amber-400 text-stone-950 shadow-sm flex items-center gap-1">
                                    <span>🎓 CLASS: {prog.targetClass}</span>
                                  </span>
                                  <span
                                    className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full uppercase ${
                                      prog.status === 'Completed'
                                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                        : 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                                    }`}
                                  >
                                    {prog.status || 'Completed'}
                                  </span>
                                </div>

                                <h4 className="text-base font-bold text-white leading-snug">
                                  {prog.title}
                                </h4>

                                {prog.description && (
                                  <p className="text-xs text-stone-400 line-clamp-2">
                                    {prog.description}
                                  </p>
                                )}

                                <div className="flex items-center gap-4 text-xs text-stone-400 font-mono flex-wrap">
                                  <span className="flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Date: {prog.date}</span>
                                  </span>
                                  <span>Year: {prog.academicYear}</span>
                                  <span>Month: {prog.month}</span>
                                  {prog.venue && (
                                    <span className="flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                                      <span>{prog.venue}</span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="shrink-0 flex items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-stone-800 justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditWingProgram(prog)}
                                  className="p-2 text-stone-300 hover:text-emerald-400 rounded-xl hover:bg-stone-800 cursor-pointer transition-colors"
                                  title="Edit Program & Class"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    requestDelete({
                                      title: 'Delete Wing Program Record',
                                      message: `Are you sure you want to remove the record for "${prog.title}" (${prog.targetClass})?`,
                                      confirmLabel: 'Delete Record',
                                      onConfirm: async () => {
                                        await deleteWingProgram(prog.id);
                                        showToast(`Program "${prog.title}" deleted.`);
                                      },
                                    });
                                  }}
                                  className="p-2 text-stone-300 hover:text-red-400 rounded-xl hover:bg-stone-800 cursor-pointer transition-colors"
                                  title="Delete Record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 text-center bg-stone-900 rounded-2xl border border-stone-800 text-stone-400 space-y-3">
                        <Calendar className="w-8 h-8 text-stone-600 mx-auto" />
                        <p className="text-sm font-semibold text-stone-300">
                          No wing conducted programs match the current filter.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleOpenAddWingProgram()}
                          className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-stone-950 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Record First Program for this Period</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ================= TAB 6: PROGRAMS ================= */}
          {activeTab === 'programs' && (
            <div className="space-y-6 max-w-5xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold font-heading text-white">Manage All Programs & Gallery</h2>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Schedule colloquiums, symposiums, dates, venues, and highlights photo gallery.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsHighlightModalOpen(true)}
                    className="px-3.5 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-amber-400" />
                    <span>Add Highlight Photo</span>
                  </button>
                  <button
                    onClick={handleOpenAddProgram}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post New Program</span>
                  </button>
                </div>
              </div>

              {/* Programs List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {database.programs.map((prog, idx) => (
                  <div
                    key={`admin-prog-${prog.id}-${idx}`}
                    className="p-4 bg-stone-900 border border-stone-800 rounded-xl flex flex-col justify-between space-y-3"
                  >
                    <div>
                      {prog.banner ? (
                        <img
                          src={prog.banner}
                          alt={prog.title}
                          className="w-full h-36 object-cover rounded-lg mb-3"
                        />
                      ) : (
                        <div className="w-full h-36 rounded-lg mb-3 bg-stone-950 border border-stone-800 flex items-center justify-center text-stone-600">
                          <ImageIcon className="w-8 h-8" />
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-[10px] font-mono text-stone-400 mb-1">
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                          {prog.category}
                        </span>
                        <span>{prog.date}</span>
                        <span>• {prog.time}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white line-clamp-1">{prog.title}</h4>
                      <p className="text-xs text-stone-400 line-clamp-2 mt-1">{prog.description}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-800 text-xs">
                      <span className="text-stone-400 truncate max-w-[200px]">📍 {prog.venue}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEditProgram(prog)}
                          className="p-1.5 text-stone-300 hover:text-emerald-400 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            requestDelete({
                              title: 'Delete Program',
                              message: `Are you sure you want to permanently delete "${prog.title}"?`,
                              confirmLabel: 'Delete Program',
                              onConfirm: async () => {
                                const ok = await deleteProgram(prog.id);
                                if (!ok) {
                                  showToast(getLastError() || `Failed to delete program "${prog.title}".`, 'error');
                                  return;
                                }
                                showToast(`Program "${prog.title}" deleted.`);
                              },
                            });
                          }}
                          className="p-1.5 text-stone-300 hover:text-red-400 cursor-pointer"
                          title="Delete Program"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Highlights Gallery Section */}
              <div className="pt-6 border-t border-stone-800">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono mb-3">
                  Highlights Photo Gallery ({database.highlights.length} Photos)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {database.highlights.map((h, idx) => (
                    <div key={`admin-hl-${h.id}-${idx}`} className="p-2 bg-stone-900 rounded-xl border border-stone-800 relative group">
                      {h.imageUrl ? (
                        <img src={h.imageUrl} alt={h.title} className="w-full h-24 object-cover rounded-lg mb-1.5" />
                      ) : (
                        <div className="w-full h-24 rounded-lg mb-1.5 bg-stone-950 flex items-center justify-center text-stone-600">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                      <span className="text-[10px] text-stone-300 truncate block font-medium">{h.title}</span>
                      <button
                        onClick={() => {
                          requestDelete({
                            title: 'Delete Highlight Photo',
                            message: `Are you sure you want to delete highlight "${h.title}"?`,
                            confirmLabel: 'Delete Photo',
                            onConfirm: async () => {
                              await deleteHighlight(h.id);
                              showToast(`Highlight "${h.title}" removed.`);
                            },
                          });
                        }}
                        className="absolute top-3 right-3 p-1 rounded bg-black/80 text-red-400 hover:text-red-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Delete Highlight Photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 7: RANKINGS ================= */}
          {activeTab === 'rankings' && (
            <div className="space-y-8 max-w-5xl">
              <div>
                <h2 className="text-xl font-bold font-heading text-white">Manage Rankings & Merit Points</h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Update Inter-Wing standings, Scholastic Laureates, and headline statistical metrics.
                </p>
              </div>

              {/* Sector A: Top Wings Championship */}
              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                    Inter-Wing Points Table ({database.rankings.topWings.length} Wings)
                  </h3>
                  <button
                    onClick={() => setIsTopWingModalOpen(true)}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Wing Standing
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-stone-950 text-stone-400 uppercase font-mono text-[10px] border-b border-stone-800">
                      <tr>
                        <th className="py-2.5 px-3">Rank</th>
                        <th className="py-2.5 px-3">Wing Name</th>
                        <th className="py-2.5 px-3">Points</th>
                        <th className="py-2.5 px-3">Badge</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800">
                      {database.rankings.topWings.map((w, idx) => (
                        <tr key={`tw-${w.wingName}-${idx}`} className="hover:bg-stone-950/50">
                          <td className="py-2.5 px-3 font-mono font-bold text-amber-400">#{w.rank}</td>
                          <td className="py-2.5 px-3 font-semibold text-white">{w.wingName}</td>
                          <td className="py-2.5 px-3 font-mono text-emerald-400 font-bold">{w.points} pts</td>
                          <td className="py-2.5 px-3 text-stone-400">{w.badge}</td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => {
                                requestDelete({
                                  title: 'Remove Wing Standing',
                                  message: `Are you sure you want to remove "${w.wingName}" from the rankings scoreboard?`,
                                  confirmLabel: 'Remove Standing',
                                  onConfirm: async () => {
                                    await deleteTopWing(w.wingName);
                                    showToast(`Wing "${w.wingName}" removed from standings.`);
                                  },
                                });
                              }}
                              className="text-stone-400 hover:text-red-400 cursor-pointer"
                              title="Delete Standing"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sector B: Scholastic Laureates */}
              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                    Scholastic Laureates ({database.rankings.topParticipants.length} Scholars)
                  </h3>
                  <button
                    onClick={() => setIsTopParticipantModalOpen(true)}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Participant
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {database.rankings.topParticipants.map((p, idx) => (
                    <div key={`admin-part-${p.name}-${idx}`} className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {p.photo ? (
                          <img src={p.photo} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-stone-700" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-stone-900 border border-stone-700 flex items-center justify-center text-stone-500 shrink-0">
                            <User className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <span className="text-[10px] font-mono text-amber-400">Rank #{p.rank}</span>
                          <h4 className="text-xs font-bold text-white">{p.name}</h4>
                          <span className="text-[10px] text-emerald-400 font-mono">{p.points} pts • {p.eventsWon} wins</span>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          requestDelete({
                            title: 'Remove Scholastic Laureate',
                            message: `Are you sure you want to remove scholar "${p.name}" from laureates?`,
                            confirmLabel: 'Remove Scholar',
                            onConfirm: async () => {
                              await deleteTopParticipant(p.name);
                              showToast(`Participant "${p.name}" removed.`);
                            },
                          });
                        }}
                        className="text-stone-400 hover:text-red-400 p-1 cursor-pointer"
                        title="Delete Participant"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sector C: Union Statistical Metrics */}
              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Union Statistical Achievements
                </h3>
                <form onSubmit={handleSaveAchievements} className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs text-stone-400 mb-1">Total Achievements</label>
                    <input
                      type="number"
                      value={achForm.totalAchievements}
                      onChange={(e) => setAchForm({ ...achForm, totalAchievements: parseInt(e.target.value) || 0 })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-400 mb-1">Outreach Drives</label>
                    <input
                      type="number"
                      value={achForm.totalOutreachInitiatives}
                      onChange={(e) => setAchForm({ ...achForm, totalOutreachInitiatives: parseInt(e.target.value) || 0 })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-400 mb-1">Events Organized</label>
                    <input
                      type="number"
                      value={achForm.eventsOrganized}
                      onChange={(e) => setAchForm({ ...achForm, eventsOrganized: parseInt(e.target.value) || 0 })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-400 mb-1">Active Scholars</label>
                    <input
                      type="number"
                      value={achForm.activeMembers}
                      onChange={(e) => setAchForm({ ...achForm, activeMembers: parseInt(e.target.value) || 0 })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-4 pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Update Metrics
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ================= TAB 9: CONTACT ================= */}
          {activeTab === 'contact' && (
            <div className="space-y-6 max-w-5xl">
              <div>
                <h2 className="text-xl font-bold font-heading text-white">Manage Contact & Grievances</h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Update secretariat credentials and review student submitted inquiries and petitions.
                </p>
              </div>

              {/* Secretariat Settings Form */}
              <form onSubmit={handleSaveContactSettings} className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Central Secretariat Office Credentials
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Official Email</label>
                    <input
                      type="email"
                      value={contactForm.officialEmail}
                      onChange={(e) => setContactForm({ ...contactForm, officialEmail: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Helpline Phone</label>
                    <input
                      type="text"
                      value={contactForm.helplinePhone}
                      onChange={(e) => setContactForm({ ...contactForm, helplinePhone: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Secondary Phone</label>
                    <input
                      type="text"
                      value={contactForm.secondaryPhone}
                      onChange={(e) => setContactForm({ ...contactForm, secondaryPhone: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Office Hours</label>
                    <input
                      type="text"
                      value={contactForm.officeHours}
                      onChange={(e) => setContactForm({ ...contactForm, officeHours: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-stone-300 mb-1">Campus Physical Address</label>
                  <textarea
                    rows={2}
                    value={contactForm.campusAddress}
                    onChange={(e) => setContactForm({ ...contactForm, campusAddress: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-white"
                  />
                </div>

                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Secretariat Info
                </button>
              </form>

              {/* Student Inquiries / Grievances Inbox */}
              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                    Incoming Student Petitions & Inquiries ({database.inquiries?.length || 0})
                  </h3>
                  <span className="text-xs text-emerald-400 font-mono">Live Sync</span>
                </div>

                <div className="space-y-3">
                  {(!database.inquiries || database.inquiries.length === 0) && (
                    <p className="text-xs text-stone-500 py-4 text-center">
                      No student petitions submitted yet.
                    </p>
                  )}

                  {database.inquiries?.map((inq, idx) => (
                    <div key={`inq-${inq.id}-${idx}`} className="p-4 bg-stone-950 border border-stone-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                            {inq.category}
                          </span>
                          <span className="text-stone-400">{inq.createdAt}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] ${
                            inq.status === 'Resolved' ? 'bg-emerald-900 text-emerald-200' : 'bg-amber-900 text-amber-200'
                          }`}>
                            {inq.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white">{inq.name} ({inq.email})</h4>
                        <p className="text-xs text-stone-300 leading-relaxed max-w-xl">{inq.message}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={inq.status}
                          onChange={async (e) => {
                            await updateInquiryStatus(inq.id, e.target.value as any);
                            showToast(`Status updated to ${e.target.value}.`);
                          }}
                          className="px-2.5 py-1.5 bg-stone-900 border border-stone-700 rounded-lg text-xs text-stone-200 cursor-pointer"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Under Review">Under Review</option>
                          <option value="Resolved">Resolved</option>
                        </select>

                        <button
                          onClick={() => {
                            requestDelete({
                              title: 'Delete Student Inquiry',
                              message: `Are you sure you want to delete inquiry from ${inq.name} (${inq.email})?`,
                              confirmLabel: 'Delete Inquiry',
                              onConfirm: async () => {
                                await deleteInquiry(inq.id);
                                showToast(`Inquiry from ${inq.name} deleted.`);
                              },
                            });
                          }}
                          className="p-1.5 text-stone-400 hover:text-red-400 cursor-pointer"
                          title="Delete Inquiry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 10: MEDIA LIBRARY ================= */}
          {activeTab === 'media' && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h2 className="text-xl font-bold font-heading text-white">Media Library & Dynamic Uploads</h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Drag and drop files to generate direct URLs for banners, leader portraits, and event posters.
                </p>
              </div>

              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 space-y-6">
                <MediaUploadZone
                  bucket="gallery"
                  label="Central Photo Upload Zone"
                  onUploadSuccess={(url) => {
                    showToast(`File uploaded successfully! URL copied.`);
                  }}
                />

                <div className="pt-4 border-t border-stone-800">
                  <h4 className="text-xs font-mono uppercase text-stone-400 font-semibold mb-3">
                    Active System Presets
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {database.highlights.slice(0, 4).map((h, idx) => (
                      <div key={`admin-preset-${h.id}-${idx}`} className="p-2 bg-stone-950 rounded-xl border border-stone-800">
                        {h.imageUrl ? (
                          <img src={h.imageUrl} alt={h.title} className="w-full h-24 object-cover rounded-lg mb-2" />
                        ) : (
                          <div className="w-full h-24 rounded-lg mb-2 bg-stone-900 flex items-center justify-center text-stone-600">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                        <span className="text-[10px] text-stone-300 truncate block">{h.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ================= MODAL: LEADER ADD/EDIT ================= */}
      {isLeaderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">
              {editingLeader ? 'Edit Executive Leader' : 'Appoint New Executive Leader'}
            </h3>

            <form onSubmit={handleSaveLeader} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={leaderForm.name}
                  onChange={(e) => setLeaderForm({ ...leaderForm, name: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-stone-300">Role</label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !isCustomLeaderRole;
                        setIsCustomLeaderRole(next);
                        if (next) {
                          setCustomRoleInput(
                            STANDARD_LEADER_ROLES.includes(leaderForm.role) ? '' : leaderForm.role
                          );
                        } else {
                          setLeaderForm({ ...leaderForm, role: 'President' });
                        }
                      }}
                      className="text-[10px] text-emerald-400 hover:text-emerald-300 underline font-mono cursor-pointer"
                    >
                      {isCustomLeaderRole ? '← Preset Roles' : '+ Custom Role'}
                    </button>
                  </div>

                  {!isCustomLeaderRole ? (
                    <select
                      value={STANDARD_LEADER_ROLES.includes(leaderForm.role) ? leaderForm.role : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomLeaderRole(true);
                          setCustomRoleInput('');
                        } else {
                          setLeaderForm({ ...leaderForm, role: e.target.value as Leader['role'] });
                        }
                      }}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      {STANDARD_LEADER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                      <option value="__custom__">+ Enter Custom Role (Khud se likhein)...</option>
                    </select>
                  ) : (
                    <div>
                      <input
                        type="text"
                        required
                        placeholder="Type custom role (e.g. Cultural Secretary)..."
                        value={customRoleInput}
                        onChange={(e) => {
                          setCustomRoleInput(e.target.value);
                          setLeaderForm({ ...leaderForm, role: e.target.value });
                        }}
                        className="w-full bg-stone-950 border border-emerald-500/80 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        autoFocus
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Tenure Year</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2026-27"
                    value={leaderForm.tenure}
                    onChange={(e) => setLeaderForm({ ...leaderForm, tenure: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Hierarchy / Duty Sequence Number */}
              <div className="p-3.5 rounded-xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-amber-400" />
                    <span>Hierarchy Position / Sequence Order</span>
                    <span className="text-amber-400 text-xs">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-amber-400 bg-amber-950/50 px-2 py-0.5 rounded border border-amber-500/30 font-bold">
                    #1 = Topmost Post
                  </span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={999}
                  required
                  placeholder="e.g. 1 for President, 2 for General Secretary..."
                  value={leaderForm.order}
                  onChange={(e) =>
                    setLeaderForm({
                      ...leaderForm,
                      order: e.target.value === '' ? '' : parseInt(e.target.value) || 1,
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Website par leaders isi number rank ke anusar pehle ya baad me display honge (1 = sabse upar/pehle, 2 = dusre number par, etc.).
                </p>
              </div>

              {isCustomLeaderRole && (
                <div className="-mt-2 flex items-center justify-between text-[11px] text-stone-400 bg-emerald-950/30 border border-emerald-800/40 rounded-lg px-2.5 py-1.5">
                  <span className="text-emerald-400 font-mono text-[10px]">
                    ✍ Custom Role: <strong className="text-white">{customRoleInput || '(typing...)'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomLeaderRole(false);
                      setLeaderForm({ ...leaderForm, role: 'President' });
                    }}
                    className="text-stone-400 hover:text-white underline text-[10px] cursor-pointer"
                  >
                    Reset to Presets
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Department</label>
                <input
                  type="text"
                  required
                  value={leaderForm.department}
                  onChange={(e) => setLeaderForm({ ...leaderForm, department: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <MediaUploadZone
                bucket="members"
                label="Official Portrait Photo"
                currentUrl={leaderForm.photo}
                onUploadSuccess={(url) => setLeaderForm({ ...leaderForm, photo: url })}
              />

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Quote / Vision</label>
                <textarea
                  rows={2}
                  value={leaderForm.quote}
                  onChange={(e) => setLeaderForm({ ...leaderForm, quote: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsLeaderModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Leader
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: NIICS IN-CHARGE ADD/EDIT ================= */}
      {isNIICSModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-amber-500/50 rounded-2xl p-6 w-full max-w-xl shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-2 mb-4">
              <Crown className="w-5 h-5 text-amber-400" />
              <h3 className="text-lg font-bold text-white">
                {editingNIICS ? 'Edit NIICS In-Charge' : 'Appoint New NIICS In-Charge'}
              </h3>
            </div>

            <form onSubmit={handleSaveNIICS} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Full Name & Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Sayyid M. Zubair Al-Bukhari"
                  value={niicsForm.name}
                  onChange={(e) => setNIICSForm({ ...niicsForm, name: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Official Designation</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Central NIICS In-Charge & Off-Campus Director"
                    value={niicsForm.designation}
                    onChange={(e) => setNIICSForm({ ...niicsForm, designation: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Tenure Year</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2026-27"
                    value={niicsForm.tenure}
                    onChange={(e) => setNIICSForm({ ...niicsForm, tenure: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Department / Directorate</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Central Directorate of Off-Campus Affairs & Academic Harmonization"
                  value={niicsForm.department}
                  onChange={(e) => setNIICSForm({ ...niicsForm, department: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <MediaUploadZone
                bucket="members"
                label="NIICS In-Charge Portrait Image"
                currentUrl={niicsForm.photo}
                onUploadSuccess={(url) => setNIICSForm({ ...niicsForm, photo: url })}
              />

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">
                  Supervised Off-Campuses (Comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="DH NIICS Chemmad, DH NIICS Hangal, DH NIICS Punganur, DH NIICS Maharashtra, DH NIICS Assam, DH NIICS West Bengal"
                  value={niicsForm.campusesText}
                  onChange={(e) => setNIICSForm({ ...niicsForm, campusesText: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Campuses will appear as interactive badges on the leadership showcase.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Vision / Official Quote</label>
                <textarea
                  rows={2}
                  placeholder="Inspiring quote or vision statement for off-campus scholars..."
                  value={niicsForm.quote}
                  onChange={(e) => setNIICSForm({ ...niicsForm, quote: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Official Email</label>
                  <input
                    type="email"
                    placeholder="niics.director@anjumanehuda.org"
                    value={niicsForm.email}
                    onChange={(e) => setNIICSForm({ ...niicsForm, email: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Direct Hotline / Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43220"
                    value={niicsForm.phone}
                    onChange={(e) => setNIICSForm({ ...niicsForm, phone: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Office Location</label>
                <input
                  type="text"
                  placeholder="Directorate Wing, Central Secretariat Quadrangle, Gate 4"
                  value={niicsForm.officeLocation}
                  onChange={(e) => setNIICSForm({ ...niicsForm, officeLocation: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsNIICSModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 hover:text-white rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold cursor-pointer shadow"
                >
                  {editingNIICS ? 'Update NIICS In-Charge' : 'Appoint NIICS In-Charge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: PROGRAM ADD/EDIT ================= */}
      {isProgramModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">
              {editingProgram ? 'Edit Program Details' : 'Create New Program'}
            </h3>

            <form onSubmit={handleSaveProgram} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={progForm.title}
                  onChange={(e) => setProgForm({ ...progForm, title: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">
                  Sector / Specialized Wing Assignment <span className="text-emerald-400">*</span>
                </label>
                <select
                  value={progForm.wingId}
                  onChange={(e) => {
                    const wid = e.target.value;
                    const wObj = database.wings.find((w) => w.id === wid);
                    setProgForm({
                      ...progForm,
                      wingId: wid,
                      wingName: wid === 'core-committee' ? 'Core Committee' : wObj?.name || 'Wing',
                    });
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer font-semibold"
                >
                  <option value="core-committee">👑 Core Committee (Apex Council)</option>
                  {database.wings
                    .filter((w) => w.id !== 'core-committee')
                    .map((w) => (
                      <option key={`prog-modal-wing-${w.id}`} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-stone-300">Category</label>
                    {!isAddingProgramCategory ? (
                      <button
                        type="button"
                        onClick={() => setIsAddingProgramCategory(true)}
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer flex items-center gap-0.5 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Category</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingProgramCategory(false);
                          setNewProgramCategoryInput('');
                        }}
                        className="text-[11px] text-stone-400 hover:text-stone-300 font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  {isAddingProgramCategory ? (
                    <div className="flex items-center gap-1.5 animate-fadeIn">
                      <input
                        type="text"
                        placeholder="Type new category..."
                        value={newProgramCategoryInput}
                        onChange={(e) => setNewProgramCategoryInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddNewCategory(newProgramCategoryInput);
                          }
                        }}
                        className="flex-1 bg-stone-950 border border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleAddNewCategory(newProgramCategoryInput)}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shrink-0 cursor-pointer shadow transition-colors"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <select
                      value={progForm.category}
                      onChange={(e) => {
                        if (e.target.value === '__ADD_NEW__') {
                          setIsAddingProgramCategory(true);
                        } else {
                          setProgForm({ ...progForm, category: e.target.value });
                        }
                      }}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      {availableProgramCategories.map((cat) => (
                        <option key={`pcat-opt-${cat}`} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__ADD_NEW__" className="text-emerald-400 font-semibold">
                        + Add Custom Category...
                      </option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Status</label>
                  <select
                    value={progForm.status}
                    onChange={(e) =>
                      setProgForm({ ...progForm, status: e.target.value as Program['status'] })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option>Upcoming</option>
                    <option>Live</option>
                    <option>Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={progForm.date}
                    onChange={(e) => setProgForm({ ...progForm, date: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Time</label>
                  <input
                    type="text"
                    required
                    value={progForm.time}
                    onChange={(e) => setProgForm({ ...progForm, time: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Venue</label>
                <input
                  type="text"
                  required
                  value={progForm.venue}
                  onChange={(e) => setProgForm({ ...progForm, venue: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <MediaUploadZone
                bucket="events"
                label="Event Banner Image"
                currentUrl={progForm.banner}
                onUploadSuccess={(url) => setProgForm({ ...progForm, banner: url })}
              />

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={progForm.description}
                  onChange={(e) => setProgForm({ ...progForm, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsProgramModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Program
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ANNOUNCEMENT ADD/EDIT ================= */}
      {isAnnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">
              {editingAnn ? 'Edit Circular / Announcement' : 'Issue New Circular'}
            </h3>

            <form onSubmit={handleSaveAnn} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Category</label>
                  <select
                    value={annForm.category}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, category: e.target.value as Announcement['category'] })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option>Circular</option>
                    <option>Event Alert</option>
                    <option>Notice</option>
                    <option>Result</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Urgency</label>
                  <select
                    value={annForm.urgency}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, urgency: e.target.value as Announcement['urgency'] })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent Gazette</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={annForm.date}
                  onChange={(e) => setAnnForm({ ...annForm, date: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Summary Details</label>
                <textarea
                  rows={3}
                  required
                  value={annForm.summary}
                  onChange={(e) => setAnnForm({ ...annForm, summary: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <MediaUploadZone
                bucket="notices"
                label="Attach Circular Image, Flyer Poster, or Document (Optional)"
                currentUrl={annForm.imageUrl || annForm.fileUrl}
                onUploadSuccess={(url) => setAnnForm({ ...annForm, imageUrl: url, fileUrl: url })}
              />

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ann-pinned"
                  checked={annForm.isPinned}
                  onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })}
                  className="rounded bg-stone-950 border-stone-700 text-emerald-600"
                />
                <label htmlFor="ann-pinned" className="text-xs text-stone-300">
                  Pin to Top of Notices Bar
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAnnModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Publish Announcement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: SOCIAL MEDIA ================= */}
      {isSocialModalOpen && (
        <div
          id="social-channel-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          onClick={() => setIsSocialModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-stone-900 border border-stone-700 rounded-2xl shadow-2xl p-6 text-stone-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-800 mb-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400 flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">
                  {editingSocial ? 'Edit Social Channel' : 'Add New Social Channel'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSocialModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSocial} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">
                  Platform Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Instagram, YouTube, WhatsApp Channel, Facebook Page..."
                  value={socialForm.platform}
                  onChange={(e) => setSocialForm({ ...socialForm, platform: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">
                  Target URL / Profile Link <span className="text-red-400">*</span>
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://..."
                  value={socialForm.url}
                  onChange={(e) => setSocialForm({ ...socialForm, url: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1.5">
                  Select Brand Icon
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_ICONS.map((preset) => {
                    const isSelected = socialForm.icon === preset.id;
                    const IconComp = preset.icon;
                    return (
                      <button
                        key={`preset-${preset.id}`}
                        type="button"
                        onClick={() => setSocialForm({ ...socialForm, icon: preset.id })}
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-center cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-emerald-950/80 border-emerald-500 text-white shadow-md'
                            : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200 hover:bg-stone-850'
                        }`}
                      >
                        <IconComp className="w-5 h-5" />
                        <span className="text-[10px] truncate max-w-full font-medium">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Display Order</label>
                  <input
                    type="number"
                    min="1"
                    value={socialForm.displayOrder}
                    onChange={(e) => setSocialForm({ ...socialForm, displayOrder: parseInt(e.target.value) || 1 })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="soc-active"
                    checked={socialForm.isActive}
                    onChange={(e) => setSocialForm({ ...socialForm, isActive: e.target.checked })}
                    className="rounded bg-stone-950 border-stone-700 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="soc-active" className="text-xs text-stone-300 cursor-pointer">
                    Show in website footer
                  </label>
                </div>
              </div>

              {/* Live Preview */}
              <div className="p-3 bg-stone-950 border border-stone-800 rounded-xl flex items-center justify-between">
                <span className="text-[10px] text-stone-500 font-mono">Footer Preview:</span>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-center text-emerald-400">
                    {renderPlatformIcon(socialForm.icon, "w-4 h-4")}
                  </div>
                  <span className="text-xs text-stone-300 font-medium truncate max-w-[150px]">
                    {socialForm.platform || 'Platform'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsSocialModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow"
                >
                  {editingSocial ? 'Save Changes' : 'Add Platform'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: HIGHLIGHT PHOTO ================= */}
      {isHighlightModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">Add Highlight Photo</h3>
            <form onSubmit={handleSaveHighlight} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={hlForm.title}
                  onChange={(e) => setHlForm({ ...hlForm, title: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <MediaUploadZone
                bucket="activities"
                label="Highlight Image"
                currentUrl={hlForm.imageUrl}
                onUploadSuccess={(url) => setHlForm({ ...hlForm, imageUrl: url })}
              />
              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsHighlightModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Photo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: QUICK CHANGE LEADER PHOTO ================= */}
      {changeLeaderPhotoModal && changeLeaderPhotoModal.isOpen && changeLeaderPhotoModal.wing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-md shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2 rounded-xl ${
                    changeLeaderPhotoModal.role === 'chairman'
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-amber-950 text-amber-400 border border-amber-800'
                  }`}
                >
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Change {changeLeaderPhotoModal.role === 'chairman' ? 'Chairman' : 'Convener'} Photo
                  </h3>
                  <p className="text-xs text-stone-400">
                    {changeLeaderPhotoModal.wing.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChangeLeaderPhotoModal(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 pt-4">
              {/* Leader Details Card */}
              <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] font-mono uppercase text-stone-400 block mb-0.5">
                    Assigned Officer
                  </span>
                  <span className="text-sm font-bold text-white block">
                    {changeLeaderPhotoModal.role === 'chairman'
                      ? changeLeaderPhotoModal.wing.chairman?.name ||
                        changeLeaderPhotoModal.wing.manager?.name ||
                        'Current Chairman'
                      : changeLeaderPhotoModal.wing.convener.name || 'Current Convener'}
                  </span>
                  <span className="text-[11px] text-stone-400 font-mono">
                    {changeLeaderPhotoModal.role === 'chairman'
                      ? changeLeaderPhotoModal.wing.chairman?.contact ||
                        changeLeaderPhotoModal.wing.manager?.contact ||
                        'chairman@anjuman.edu'
                      : changeLeaderPhotoModal.wing.convener?.contact || 'convener@anjuman.edu'}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider ${
                    changeLeaderPhotoModal.role === 'chairman'
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-amber-950 text-amber-400 border border-amber-800'
                  }`}
                >
                  {changeLeaderPhotoModal.role}
                </span>
              </div>

              {/* Upload Component with instant preview */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">
                  Upload Passport Photo:
                </label>
                <MediaUploadZone
                  bucket="members"
                  label={`Upload New ${changeLeaderPhotoModal.role === 'chairman' ? 'Chairman' : 'Convener'} Photo`}
                  currentUrl={changeLeaderPhotoModal.newPhotoUrl}
                  onUploadSuccess={(url) => {
                    setChangeLeaderPhotoModal((prev) => (prev ? { ...prev, newPhotoUrl: url } : null));
                    showToast('Photo uploaded successfully!');
                  }}
                />
              </div>

              {/* Manual URL input fallback */}
              <div>
                <label className="block text-[11px] font-medium text-stone-400 mb-1">
                  Or Paste Direct Image URL:
                </label>
                <input
                  type="url"
                  placeholder="https://... or /uploads/..."
                  value={changeLeaderPhotoModal.newPhotoUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    setChangeLeaderPhotoModal((prev) => (prev ? { ...prev, newPhotoUrl: val } : null));
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800/40 text-[11px] text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                <span>
                  Replacing this photo will instantly update both the website wings section and leadership archives.
                </span>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setChangeLeaderPhotoModal(null)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={changeLeaderPhotoModal.isSaving || !changeLeaderPhotoModal.newPhotoUrl}
                  onClick={handleSaveChangedLeaderPhoto}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow transition-all"
                >
                  {changeLeaderPhotoModal.isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Photo...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save & Replace Photo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDIT WING & HISTORY ================= */}
      {isWingModalOpen && editingWing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-xl shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-1">
              Edit Wing & Leadership History: {editingWing.name}
            </h3>
            <p className="text-xs text-stone-400 mb-4">
              Update current wing office-bearers or add previous year archive records.
            </p>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Chairman Column */}
                <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-emerald-400">Chairman</label>
                    <span className="text-[10px] font-mono text-emerald-400/80 uppercase">Passport Photo</span>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. MD Ahrar Alam"
                      value={editingWing.chairman?.name || editingWing.manager?.name || ''}
                      onChange={(e) => {
                        const updated = {
                          name: e.target.value,
                          contact: editingWing.chairman?.contact || editingWing.manager?.contact || '',
                          photo: editingWing.chairman?.photo || editingWing.chairmanPhoto || editingWing.manager?.photo || '',
                        };
                        setEditingWing({
                          ...editingWing,
                          chairman: updated,
                          chairmanPhoto: updated.photo,
                          manager: updated,
                        });
                      }}
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Email / Contact</label>
                    <input
                      type="text"
                      placeholder="chairman@anjuman.edu"
                      value={editingWing.chairman?.contact || editingWing.manager?.contact || ''}
                      onChange={(e) => {
                        const updated = {
                          name: editingWing.chairman?.name || editingWing.manager?.name || '',
                          contact: e.target.value,
                          photo: editingWing.chairman?.photo || editingWing.chairmanPhoto || editingWing.manager?.photo || '',
                        };
                        setEditingWing({
                          ...editingWing,
                          chairman: updated,
                          chairmanPhoto: updated.photo,
                          manager: updated,
                        });
                      }}
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <MediaUploadZone
                      bucket="members"
                      label="Upload Chairman Passport Photo"
                      currentUrl={editingWing.chairman?.photo || editingWing.chairmanPhoto || editingWing.manager?.photo}
                      onUploadSuccess={(url) => {
                        const updated = {
                          name: editingWing.chairman?.name || editingWing.manager?.name || '',
                          contact: editingWing.chairman?.contact || editingWing.manager?.contact || '',
                          photo: url,
                        };
                        setEditingWing({
                          ...editingWing,
                          chairman: updated,
                          chairmanPhoto: url,
                          manager: updated,
                        });
                        showToast('Chairman passport photo uploaded.');
                      }}
                    />
                    <div className="mt-2">
                      <label className="block text-[10px] text-stone-400 mb-0.5">Or Chairman Photo URL</label>
                      <input
                        type="url"
                        placeholder="https://... or /uploads/..."
                        value={editingWing.chairman?.photo || editingWing.chairmanPhoto || editingWing.manager?.photo || ''}
                        onChange={(e) => {
                          const url = e.target.value;
                          const updated = {
                            name: editingWing.chairman?.name || editingWing.manager?.name || '',
                            contact: editingWing.chairman?.contact || editingWing.manager?.contact || '',
                            photo: url,
                          };
                          setEditingWing({
                            ...editingWing,
                            chairman: updated,
                            chairmanPhoto: url,
                            manager: updated,
                          });
                        }}
                        className="w-full bg-stone-900 border border-stone-700 rounded-xl px-2.5 py-1 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Convener Column */}
                <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-amber-400">Convener</label>
                    <span className="text-[10px] font-mono text-amber-400/80 uppercase">Passport Photo</span>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Sabir Alam"
                      value={editingWing.convener.name}
                      onChange={(e) =>
                        setEditingWing({
                          ...editingWing,
                          convener: {
                            name: e.target.value,
                            contact: editingWing.convener?.contact || '',
                            photo: editingWing.convener?.photo || editingWing.convenerPhoto || '',
                          },
                        })
                      }
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Email / Contact</label>
                    <input
                      type="text"
                      placeholder="convener@anjuman.edu"
                      value={editingWing.convener?.contact || ''}
                      onChange={(e) =>
                        setEditingWing({
                          ...editingWing,
                          convener: {
                            name: editingWing.convener.name,
                            contact: e.target.value,
                            photo: editingWing.convener?.photo || editingWing.convenerPhoto || '',
                          },
                        })
                      }
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <MediaUploadZone
                      bucket="members"
                      label="Upload Convener Passport Photo"
                      currentUrl={editingWing.convener?.photo || editingWing.convenerPhoto}
                      onUploadSuccess={(url) => {
                        setEditingWing({
                          ...editingWing,
                          convener: {
                            name: editingWing.convener.name,
                            contact: editingWing.convener?.contact || '',
                            photo: url,
                          },
                          convenerPhoto: url,
                        });
                        showToast('Convener passport photo uploaded.');
                      }}
                    />
                    <div className="mt-2">
                      <label className="block text-[10px] text-stone-400 mb-0.5">Or Convener Photo URL</label>
                      <input
                        type="url"
                        placeholder="https://... or /uploads/..."
                        value={editingWing.convener?.photo || editingWing.convenerPhoto || ''}
                        onChange={(e) => {
                          const url = e.target.value;
                          setEditingWing({
                            ...editingWing,
                            convener: {
                              name: editingWing.convener.name,
                              contact: editingWing.convener?.contact || '',
                              photo: url,
                            },
                            convenerPhoto: url,
                          });
                        }}
                        className="w-full bg-stone-900 border border-stone-700 rounded-xl px-2.5 py-1 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-stone-400 mb-1">Wing Description</label>
                <textarea
                  rows={2}
                  value={editingWing.description}
                  onChange={(e) => setEditingWing({ ...editingWing, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              {/* Add Historical Archive Entry */}
              <div className="p-4 bg-stone-950 rounded-xl border border-stone-800 space-y-3">
                <span className="text-xs font-mono font-bold text-amber-400 uppercase">
                  Add Historical Tenure Record (Chairman & Convener)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Tenure (e.g. 2024-25)"
                    value={newHistoryEntry.tenure}
                    onChange={(e) => setNewHistoryEntry({ ...newHistoryEntry, tenure: e.target.value })}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="Chairman"
                    value={newHistoryEntry.chairman}
                    onChange={(e) => setNewHistoryEntry({ ...newHistoryEntry, chairman: e.target.value })}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="Convener"
                    value={newHistoryEntry.convener}
                    onChange={(e) => setNewHistoryEntry({ ...newHistoryEntry, convener: e.target.value })}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddWingHistory}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold px-3 py-1.5 cursor-pointer"
                  >
                    + Add Archive
                  </button>
                </div>

                {/* List of existing historical tenures with delete option */}
                {editingWing.history && editingWing.history.length > 0 && (
                  <div className="pt-2 border-t border-stone-800 space-y-1.5">
                    <span className="text-[10px] font-mono text-stone-400 uppercase block">
                      Saved Historical Tenures ({editingWing.history.length}):
                    </span>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {editingWing.history.map((h, hIdx) => (
                        <div
                          key={`wing-hist-entry-${hIdx}`}
                          className="p-2 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-amber-400 font-bold">{h.tenure}</span>
                            <span className="text-stone-300">
                              <strong className="text-white">Chairman:</strong> {h.chairman || h.manager || 'N/A'}
                            </span>
                            <span className="text-stone-600">•</span>
                            <span className="text-stone-300">
                              <strong className="text-white">Convener:</strong> {h.convener || 'N/A'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              requestDelete({
                                title: 'Delete Historical Tenure Record',
                                message: `Remove tenure ${h.tenure} archive from ${editingWing.name}?`,
                                confirmLabel: 'Delete Record',
                                onConfirm: async () => {
                                  const updatedHistory = (editingWing.history || []).filter((_, idx) => idx !== hIdx);
                                  await updateWing(editingWing.id, { history: updatedHistory });
                                  setEditingWing({ ...editingWing, history: updatedHistory });
                                  showToast(`Tenure ${h.tenure} archive removed.`);
                                },
                              });
                            }}
                            className="p-1 text-stone-400 hover:text-red-400 rounded cursor-pointer"
                            title="Delete tenure record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsWingModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const payload = {
                      ...editingWing,
                      manager: editingWing.chairman || editingWing.manager,
                    };
                    const ok = await updateWing(editingWing.id, payload);
                    if (!ok) {
                      showToast(getLastError() || `Failed to save wing "${editingWing.name}" to Supabase.`, 'error');
                      return;
                    }
                    showToast(`Wing "${editingWing.name}" saved.`);
                    setIsWingModalOpen(false);
                  }}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Wing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD NEW WING ================= */}
      {isAddWingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">Establish New Wing / Council</h3>
            <form onSubmit={handleSaveNewWing} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Wing Name</label>
                <input
                  type="text"
                  required
                  value={newWingForm.name}
                  onChange={(e) => setNewWingForm({ ...newWingForm, name: e.target.value })}
                  placeholder="e.g. Media & Press Wing"
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Short Name</label>
                  <input
                    type="text"
                    required
                    value={newWingForm.shortName}
                    onChange={(e) => setNewWingForm({ ...newWingForm, shortName: e.target.value })}
                    placeholder="MPW"
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">Tenure</label>
                  <input
                    type="text"
                    required
                    value={newWingForm.currentTenure}
                    onChange={(e) => setNewWingForm({ ...newWingForm, currentTenure: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newWingForm.description}
                  onChange={(e) => setNewWingForm({ ...newWingForm, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Chairman Column */}
                <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-emerald-400">Chairman</label>
                    <span className="text-[10px] font-mono text-emerald-400/80 uppercase">Passport Photo</span>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={newWingForm.chairman.name}
                      onChange={(e) =>
                        setNewWingForm({
                          ...newWingForm,
                          chairman: { ...newWingForm.chairman, name: e.target.value },
                        })
                      }
                      placeholder="e.g. MD Ahrar Alam"
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Email / Contact</label>
                    <input
                      type="text"
                      value={newWingForm.chairman.contact}
                      onChange={(e) =>
                        setNewWingForm({
                          ...newWingForm,
                          chairman: { ...newWingForm.chairman, contact: e.target.value },
                        })
                      }
                      placeholder="chairman@anjuman.edu"
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <MediaUploadZone
                      bucket="members"
                      label="Upload Chairman Passport Photo"
                      currentUrl={newWingForm.chairman.photo}
                      onUploadSuccess={(url) => {
                        setNewWingForm({
                          ...newWingForm,
                          chairman: { ...newWingForm.chairman, photo: url },
                        });
                        showToast('Chairman passport photo uploaded.');
                      }}
                    />
                  </div>
                </div>

                {/* Convener Column */}
                <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-amber-400">Convener</label>
                    <span className="text-[10px] font-mono text-amber-400/80 uppercase">Passport Photo</span>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={newWingForm.convener.name}
                      onChange={(e) =>
                        setNewWingForm({
                          ...newWingForm,
                          convener: { ...newWingForm.convener, name: e.target.value },
                        })
                      }
                      placeholder="e.g. Sabir Alam"
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Email / Contact</label>
                    <input
                      type="text"
                      value={newWingForm.convener.contact}
                      onChange={(e) =>
                        setNewWingForm({
                          ...newWingForm,
                          convener: { ...newWingForm.convener, contact: e.target.value },
                        })
                      }
                      placeholder="convener@anjuman.edu"
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <MediaUploadZone
                      bucket="members"
                      label="Upload Convener Passport Photo"
                      currentUrl={newWingForm.convener.photo}
                      onUploadSuccess={(url) => {
                        setNewWingForm({
                          ...newWingForm,
                          convener: { ...newWingForm.convener, photo: url },
                        });
                        showToast('Convener passport photo uploaded.');
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddWingModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Create Wing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD / EDIT FOUNDATIONAL PILLAR ================= */}
      {isPillarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-stone-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>{editingPillar ? 'Edit Foundational Pillar' : 'Add New Foundational Pillar'}</span>
                {editingPillar && (
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                    {editingPillar.name}
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setIsPillarModalOpen(false)}
                className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSavePillar} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">
                    Pillar Name (Primary) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ta'lim, Tarbiyah, Khidmah"
                    value={pillarForm.name}
                    onChange={(e) => setPillarForm({ ...pillarForm, name: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">
                    English Title / Subtitle *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Illuminated Education"
                    value={pillarForm.englishTitle}
                    onChange={(e) => setPillarForm({ ...pillarForm, englishTitle: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">
                  Description / Principle Text *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the ethos, scholastic depth, or moral mission of this pillar..."
                  value={pillarForm.desc}
                  onChange={(e) => setPillarForm({ ...pillarForm, desc: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">
                    Arabic Motto / Verse
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ"
                    value={pillarForm.arabicMotto}
                    onChange={(e) => setPillarForm({ ...pillarForm, arabicMotto: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-amber-200 font-serif focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-300 mb-1">
                    Motto Meaning / Translation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Scholastic Depth & Enlightened Inquiry"
                    value={pillarForm.arabicMeaning}
                    onChange={(e) => setPillarForm({ ...pillarForm, arabicMeaning: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">
                  Color Accent Theme
                </label>
                <select
                  value={pillarForm.colorName}
                  onChange={(e) => setPillarForm({ ...pillarForm, colorName: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="emerald">Emerald Green (Knowledge & Ta'lim)</option>
                  <option value="amber">Amber Gold (Tarbiyah & Character)</option>
                  <option value="sky">Sky Blue (Khidmah & Public Service)</option>
                  <option value="purple">Royal Purple (Ittihad & Unity)</option>
                  <option value="rose">Rose Red (Vigor & Leadership)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsPillarModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-950 flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingPillar ? 'Save Pillar Changes' : 'Create Pillar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD TOP WING RANKING ================= */}
      {isTopWingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-md shadow-2xl text-stone-100">
            <h3 className="text-lg font-bold text-white mb-4">Add Wing to Leaderboard</h3>
            <form onSubmit={handleSaveTopWing} className="space-y-3">
              <div>
                <label className="block text-xs text-stone-300 mb-1">Rank Position (#)</label>
                <input
                  type="number"
                  required
                  value={topWingForm.rank}
                  onChange={(e) => setTopWingForm({ ...topWingForm, rank: parseInt(e.target.value) || 1 })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-300 mb-1">Wing Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Literary & Debating Club"
                  value={topWingForm.wingName}
                  onChange={(e) => setTopWingForm({ ...topWingForm, wingName: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-300 mb-1">Points</label>
                <input
                  type="number"
                  required
                  value={topWingForm.points}
                  onChange={(e) => setTopWingForm({ ...topWingForm, points: parseInt(e.target.value) || 0 })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-300 mb-1">Standing Badge</label>
                <input
                  type="text"
                  placeholder="e.g. Current Champion"
                  value={topWingForm.badge}
                  onChange={(e) => setTopWingForm({ ...topWingForm, badge: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsTopWingModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Standing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD TOP PARTICIPANT ================= */}
      {isTopParticipantModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-md shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">Add Scholastic Laureate</h3>
            <form onSubmit={handleSaveTopParticipant} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-stone-300 mb-1">Rank Position</label>
                  <input
                    type="number"
                    required
                    value={topPartForm.rank}
                    onChange={(e) => setTopPartForm({ ...topPartForm, rank: parseInt(e.target.value) || 1 })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-300 mb-1">Points</label>
                  <input
                    type="number"
                    required
                    value={topPartForm.points}
                    onChange={(e) => setTopPartForm({ ...topPartForm, points: parseInt(e.target.value) || 0 })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1">Student Scholar Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Zaid Haris"
                  value={topPartForm.name}
                  onChange={(e) => setTopPartForm({ ...topPartForm, name: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1">Department</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Department of Arabic & Linguistics"
                  value={topPartForm.department}
                  onChange={(e) => setTopPartForm({ ...topPartForm, department: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <MediaUploadZone
                bucket="members"
                label="Portrait Photo"
                currentUrl={topPartForm.photo}
                onUploadSuccess={(url) => setTopPartForm({ ...topPartForm, photo: url })}
              />

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsTopParticipantModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Laureate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD / EDIT CORE COMMITTEE POSTER ================= */}
      {isPosterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl text-stone-100 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingPoster ? 'Edit Core Committee Poster' : 'Upload Core Committee Poster'}
                  </h3>
                  <p className="text-xs text-stone-400">Standard A4 Format (210×297mm) Year-wise Archive</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPosterModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePoster} className="space-y-4">
              {/* Academic Year / Tenure */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Academic Year / Tenure <span className="text-emerald-400">*</span>
                </label>
                <div className="flex items-center gap-2 mb-2">
                  {['2026-27', '2025-26', '2024-25'].map((quickYr) => (
                    <button
                      key={`quick-yr-${quickYr}`}
                      type="button"
                      onClick={() => setPosterForm({ ...posterForm, tenure: quickYr })}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold border transition-all ${
                        posterForm.tenure === quickYr
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-stone-950 text-stone-400 border-stone-800 hover:border-stone-700'
                      }`}
                    >
                      {quickYr}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2026-27"
                  value={posterForm.tenure}
                  onChange={(e) => setPosterForm({ ...posterForm, tenure: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              {/* Poster Title */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Poster Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. ANJUMAN-E-HUDA Official Core Committee 2026-27"
                  value={posterForm.title}
                  onChange={(e) => setPosterForm({ ...posterForm, title: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Description / Archival Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Official ceremonial roster and constitutional cabinet gazette."
                  value={posterForm.description}
                  onChange={(e) => setPosterForm({ ...posterForm, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Poster Image Upload */}
              <div>
                <MediaUploadZone
                  bucket="posters"
                  label="Upload A4 Poster File (High-Resolution JPG / PNG / WebP)"
                  currentUrl={posterForm.posterUrl}
                  onUploadSuccess={(url) => {
                    setPosterForm((prev) => ({ ...prev, posterUrl: url }));
                    showToast('A4 Poster image uploaded successfully.');
                  }}
                />
              </div>

              {/* Direct URL input fallback */}
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">
                  Or Direct Image URL
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={posterForm.posterUrl}
                  onChange={(e) => setPosterForm({ ...posterForm, posterUrl: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-1.5 text-xs text-stone-300 focus:outline-none focus:border-emerald-500 font-mono text-[11px]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsPosterModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow transition-colors"
                >
                  {editingPoster ? 'Update Poster' : 'Save & Publish Poster'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD / EDIT WING PROGRAM (CLASS & TARGET AUDIENCE ARCHIVE) ================= */}
      {isWingProgramModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className={`bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full shadow-2xl text-stone-100 max-h-[92vh] overflow-y-auto space-y-4 transition-all ${
              !editingWingProgram && wingModalMode !== 'full' ? 'max-w-5xl' : 'max-w-xl'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-950 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  {!editingWingProgram && wingModalMode === 'excel' ? (
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Calendar className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>
                      {wingProgramForm.wingId === 'core-committee'
                        ? editingWingProgram
                          ? 'Edit Core Committee Program'
                          : 'Upload Core Committee Program'
                        : editingWingProgram
                        ? 'Edit Conducted Wing Program'
                        : 'Record Conducted Wing Program'}
                    </span>
                    {wingProgramForm.wingId === 'core-committee' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-mono font-black uppercase shadow-xs">
                        Apex Program
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-stone-400">
                    {!editingWingProgram && wingModalMode === 'excel'
                      ? 'Download Excel format, upload multiple Core Committee & Wing programs, preview & edit before submit'
                      : !editingWingProgram && wingModalMode === 'quick'
                      ? 'Quickly enter ONLY Program Name, Date & Category for multiple rows at once'
                      : wingProgramForm.wingId === 'core-committee'
                      ? 'Upload program directly to the highlighted Core Committee column on the portal'
                      : 'Archive program name, target class/audience, and date for future committee records'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsWingProgramModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher when Adding New Program */}
            {!editingWingProgram && (
              <div className="flex flex-wrap items-center gap-1.5 bg-stone-950 p-1 rounded-xl border border-stone-800">
                <button
                  type="button"
                  onClick={() => setWingModalMode('full')}
                  className={`flex-1 min-w-[110px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    wingModalMode === 'full'
                      ? 'bg-stone-800 text-white border border-stone-600'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  Single Form
                </button>
                <button
                  type="button"
                  onClick={() => setWingModalMode('quick')}
                  className={`flex-1 min-w-[150px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    wingModalMode === 'quick'
                      ? 'bg-amber-400 text-stone-950 shadow'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  Quick (Name, Date & Category)
                </button>
                <button
                  type="button"
                  onClick={() => setWingModalMode('excel')}
                  className={`flex-1 min-w-[140px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    wingModalMode === 'excel'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel Upload (.xlsx)</span>
                </button>
              </div>
            )}

            {!editingWingProgram && wingModalMode !== 'full' ? (
              <BulkProgramsUploadPanel
                wings={database.wings}
                defaultWingId={wingProgramForm.wingId || 'core-committee'}
                initialMode={wingModalMode === 'quick' ? 'quick' : 'excel'}
                onBulkSave={addWingProgramsBulk}
                onSuccessClose={() => setIsWingProgramModalOpen(false)}
                showToast={showToast}
              />
            ) : (
            <form onSubmit={handleSaveWingProgram} className="space-y-4">
              {/* Specialized Wing Selection */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Select Specialized Wing or Executive Council <span className="text-emerald-400">*</span>
                </label>
                <select
                  required
                  value={wingProgramForm.wingId}
                  onChange={(e) => {
                    if (e.target.value === 'core-committee') {
                      setWingProgramForm((prev) => ({
                        ...prev,
                        wingId: 'core-committee',
                        wingName: 'Core Committee',
                        academicYear: prev.academicYear || '2026-27',
                      }));
                    } else {
                      const selWing = database.wings.find((w) => w.id === e.target.value);
                      setWingProgramForm((prev) => ({
                        ...prev,
                        wingId: e.target.value,
                        wingName: selWing?.name || '',
                        academicYear: selWing?.currentTenure || prev.academicYear,
                      }));
                    }
                  }}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                >
                  <option value="core-committee">★ Core Committee (Apex Executive)</option>
                  {database.wings.map((w) => (
                    <option key={`modal-wing-opt-${w.id}`} value={w.id}>
                      {w.name} ({w.shortName})
                    </option>
                  ))}
                </select>
              </div>

              {/* Program Name */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Program Name / Title <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tafseer-e-Quran Comprehensive Seminar & Qiraat Workshop"
                  value={wingProgramForm.title}
                  onChange={(e) => setWingProgramForm({ ...wingProgramForm, title: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Category / Target Class (Kis ke liye chalaya tha) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-stone-300">
                    Category / Target Class <span className="text-amber-400 font-normal">(Kis Ke Liye Chalaya Tha)</span> <span className="text-emerald-400">*</span>
                  </label>
                  <span className="text-[10px] text-stone-400 font-mono">Select quick class or type custom</span>
                </div>

                {/* Quick Class Pills */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    'Aliya 1st Year',
                    'Aliya 2nd Year',
                    'Aliya 1st & 2nd Year',
                    'Sanawiya Scholars',
                    'Fazilat Final Year',
                    'High School Scholars',
                    'All Campus Scholars',
                    'General Public / Off-Campus',
                  ].map((quickClass) => (
                    <button
                      key={`quick-cls-${quickClass}`}
                      type="button"
                      onClick={() => setWingProgramForm((prev) => ({ ...prev, targetClass: quickClass }))}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono transition-all border cursor-pointer ${
                        wingProgramForm.targetClass === quickClass
                          ? 'bg-amber-400 text-stone-950 font-bold border-amber-300 shadow-sm'
                          : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-stone-200 hover:border-stone-700'
                      }`}
                    >
                      {quickClass}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  required
                  placeholder="e.g. Aliya 1st Year, Sanawiya, Fazilat, or Youth Delegation"
                  value={wingProgramForm.targetClass}
                  onChange={(e) => setWingProgramForm({ ...wingProgramForm, targetClass: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              {/* Date, Month & Academic Year Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Specific Date */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Event Date <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={wingProgramForm.date}
                    onChange={(e) => {
                      const newDate = e.target.value;
                      let derivedMonth = wingProgramForm.month;
                      let derivedYear = wingProgramForm.academicYear;
                      if (newDate) {
                        try {
                          const d = new Date(newDate);
                          if (!isNaN(d.getTime())) {
                            derivedMonth = d.toLocaleString('en-US', { month: 'long' });
                            const y = d.getFullYear();
                            const m = d.getMonth() + 1;
                            if (m >= 7) {
                              derivedYear = `${y}-${(y + 1).toString().slice(2)}`;
                            } else {
                              derivedYear = `${y - 1}-${y.toString().slice(2)}`;
                            }
                          }
                        } catch {}
                      }
                      setWingProgramForm((prev) => ({
                        ...prev,
                        date: newDate,
                        month: derivedMonth,
                        academicYear: derivedYear,
                      }));
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                {/* Academic Year */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Academic Year <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2026-27"
                    value={wingProgramForm.academicYear}
                    onChange={(e) => setWingProgramForm({ ...wingProgramForm, academicYear: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                {/* Month */}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Month <span className="text-emerald-400">*</span>
                  </label>
                  <select
                    value={wingProgramForm.month}
                    onChange={(e) => setWingProgramForm({ ...wingProgramForm, month: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {[
                      'January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'
                    ].map((m) => (
                      <option key={`prog-month-opt-${m}`} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status & Venue */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Status</label>
                  <select
                    value={wingProgramForm.status}
                    onChange={(e) =>
                      setWingProgramForm({
                        ...wingProgramForm,
                        status: e.target.value as 'Completed' | 'Upcoming' | 'Ongoing',
                      })
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Completed">Completed (Organized)</option>
                    <option value="Upcoming">Upcoming (Scheduled)</option>
                    <option value="Ongoing">Ongoing (Active Drive)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Venue / Campus Location (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Main Auditorium / Seminar Hall"
                    value={wingProgramForm.venue}
                    onChange={(e) => setWingProgramForm({ ...wingProgramForm, venue: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Description / Summary Report */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Program Report / Key Highlights (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Brief summary of outcomes, key speakers, or student participation counts..."
                  value={wingProgramForm.description}
                  onChange={(e) => setWingProgramForm({ ...wingProgramForm, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsWingProgramModalOpen(false)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-stone-950 rounded-xl text-xs font-bold cursor-pointer shadow transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{editingWingProgram ? 'Update Wing Program' : 'Save Wing Program'}</span>
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: EXCEL BULK UPLOAD & QUICK ENTRY ================= */}
      <BulkProgramsUploadModal
        isOpen={isBulkProgramsModalOpen}
        onClose={() => setIsBulkProgramsModalOpen(false)}
        wings={database.wings}
        defaultWingId={bulkProgramsDefaultWingId}
        initialMode={bulkProgramsInitialMode}
        onBulkSave={addWingProgramsBulk}
        onSuccessClose={() => setIsBulkProgramsModalOpen(false)}
        showToast={showToast}
      />

      {/* ================= MODAL: SUPABASE SQL SCRIPT GUIDE ================= */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 w-full max-w-xl shadow-2xl text-stone-100 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-950 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Copy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Supabase SQL Migration Script</h3>
                  <p className="text-xs text-stone-400">Wing Programs, Core Committee Posters & Hierarchy RLS</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Run this SQL script in your <strong>Supabase Dashboard ➔ SQL Editor</strong> to create the <code className="text-amber-400 bg-stone-950 px-1 py-0.5 rounded font-mono">wing_programs</code> table, <code className="text-emerald-400 bg-stone-950 px-1 py-0.5 rounded font-mono">core_committee_posters</code> table, and add <code className="text-cyan-400 bg-stone-950 px-1 py-0.5 rounded font-mono">order_index</code> column for duty hierarchy ranking.
            </p>

            <div className="relative">
              <pre className="p-4 bg-stone-950 rounded-xl border border-stone-800 text-emerald-300 font-mono text-[11px] overflow-x-auto leading-relaxed max-h-72">
                {`${WING_PROGRAMS_SQL_SCHEMA}\n\n${CORE_COMMITTEE_POSTERS_SQL_SCHEMA}\n\n${LEADERSHIP_ORDER_SQL_SCHEMA}`}
              </pre>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${WING_PROGRAMS_SQL_SCHEMA}\n\n${CORE_COMMITTEE_POSTERS_SQL_SCHEMA}\n\n${LEADERSHIP_ORDER_SQL_SCHEMA}`);
                  setSqlCopied(true);
                  showToast('SQL script copied to clipboard!');
                  setTimeout(() => setSqlCopied(false), 3000);
                }}
                className="absolute top-2.5 right-2.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow border border-stone-700 transition-colors cursor-pointer"
              >
                {sqlCopied ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-amber-400" />
                    <span>Copy All SQL</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-3 bg-stone-950/80 rounded-xl border border-stone-800 text-xs text-stone-400 space-y-1">
              <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                <span>Supabase Storage Bucket:</span>
              </div>
              <p className="text-[11px] text-stone-400">
                Posters are stored in the <code className="text-emerald-400 bg-stone-900 px-1 py-0.5 rounded">posters</code> or <code className="text-emerald-400 bg-stone-900 px-1 py-0.5 rounded">gallery</code> bucket. Ensure public read access is enabled for the bucket in Supabase Storage.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="px-5 py-2 bg-stone-800 hover:bg-stone-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= IN-APP DELETE CONFIRMATION MODAL ================= */}
      {deleteModal?.isOpen && (
        <div className="fixed inset-0 z-[100] bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{deleteModal.title}</h3>
                <p className="text-xs text-stone-400">Irreversible Action</p>
              </div>
            </div>

            <p className="text-sm text-stone-300 leading-relaxed bg-stone-950/60 p-3.5 rounded-xl border border-stone-800/80">
              {deleteModal.message}
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-800">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModal(null)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    await deleteModal.onConfirm();
                    setDeleteModal(null);
                  } catch (err) {
                    console.error('Delete error:', err);
                    showToast('Failed to complete delete operation');
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-red-950/50 transition-colors"
              >
                {isDeleting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{isDeleting ? 'Deleting...' : (deleteModal.confirmLabel || 'Yes, Delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
