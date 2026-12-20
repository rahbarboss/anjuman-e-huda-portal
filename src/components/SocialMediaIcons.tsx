import React from 'react';
import {
  Instagram,
  Youtube,
  Facebook,
  Twitter,
  Linkedin,
  MessageCircle,
  Send,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { SocialLink } from '../types';

export function normalizeSocialUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('mailto:') || trimmed.startsWith('tel:')) return trimmed;
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

function detectPlatformKey(iconName?: string, platform?: string): string {
  const iconNorm = (iconName || '').toLowerCase().trim();
  const known = ['instagram', 'youtube', 'facebook', 'twitter', 'x', 'linkedin', 'whatsapp', 'telegram', 'globe', 'website'];
  if (known.includes(iconNorm)) return iconNorm === 'x' ? 'twitter' : iconNorm === 'website' ? 'globe' : iconNorm;

  const platNorm = (platform || '').toLowerCase().trim();
  if (platNorm.includes('insta')) return 'instagram';
  if (platNorm.includes('you')) return 'youtube';
  if (platNorm.includes('face') || platNorm === 'fb') return 'facebook';
  if (platNorm.includes('twit') || platNorm === 'x') return 'twitter';
  if (platNorm.includes('link')) return 'linkedin';
  if (platNorm.includes('whats') || platNorm.includes('wa.me')) return 'whatsapp';
  if (platNorm.includes('tele') || platNorm.includes('t.me')) return 'telegram';
  return 'globe';
}

export function getActiveSocialLinks(socialLinks?: SocialLink[]): (SocialLink & { href: string })[] {
  if (!Array.isArray(socialLinks)) return [];
  return socialLinks
    .filter((s) => s && s.isActive !== false && normalizeSocialUrl(s.url))
    .map((s) => ({
      ...s,
      href: normalizeSocialUrl(s.url),
    }))
    .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
}

export function renderSocialBrandIcon(iconName?: string, platform?: string, className = 'w-4 h-4') {
  const key = detectPlatformKey(iconName, platform);
  switch (key) {
    case 'instagram':
      return <Instagram className={className} />;
    case 'youtube':
      return <Youtube className={className} />;
    case 'facebook':
      return <Facebook className={className} />;
    case 'twitter':
      return <Twitter className={className} />;
    case 'linkedin':
      return <Linkedin className={className} />;
    case 'whatsapp':
      return <MessageCircle className={className} />;
    case 'telegram':
      return <Send className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export function getSocialCardClasses(iconName?: string, platform?: string): {
  iconWrap: string;
  hoverBorder: string;
} {
  const key = detectPlatformKey(iconName, platform);
  switch (key) {
    case 'instagram':
      return {
        iconWrap: 'bg-rose-50 text-rose-600 border-rose-200 group-hover:bg-rose-600 group-hover:text-white group-hover:border-rose-600',
        hoverBorder: 'hover:border-rose-300',
      };
    case 'youtube':
      return {
        iconWrap: 'bg-red-50 text-red-600 border-red-200 group-hover:bg-red-600 group-hover:text-white group-hover:border-red-600',
        hoverBorder: 'hover:border-red-300',
      };
    case 'facebook':
      return {
        iconWrap: 'bg-blue-50 text-blue-600 border-blue-200 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600',
        hoverBorder: 'hover:border-blue-300',
      };
    case 'twitter':
      return {
        iconWrap: 'bg-stone-100 text-stone-800 border-stone-300 group-hover:bg-stone-900 group-hover:text-white group-hover:border-stone-900',
        hoverBorder: 'hover:border-stone-400',
      };
    case 'linkedin':
      return {
        iconWrap: 'bg-sky-50 text-sky-700 border-sky-200 group-hover:bg-sky-700 group-hover:text-white group-hover:border-sky-700',
        hoverBorder: 'hover:border-sky-300',
      };
    case 'whatsapp':
      return {
        iconWrap: 'bg-emerald-50 text-emerald-700 border-emerald-200 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600',
        hoverBorder: 'hover:border-emerald-300',
      };
    case 'telegram':
      return {
        iconWrap: 'bg-sky-50 text-sky-600 border-sky-200 group-hover:bg-sky-500 group-hover:text-white group-hover:border-sky-500',
        hoverBorder: 'hover:border-sky-300',
      };
    default:
      return {
        iconWrap: 'bg-amber-50 text-amber-700 border-amber-200 group-hover:bg-emerald-700 group-hover:text-white group-hover:border-emerald-700',
        hoverBorder: 'hover:border-emerald-300',
      };
  }
}

export function getSocialFooterHoverClass(iconName?: string, platform?: string): string {
  const key = detectPlatformKey(iconName, platform);
  switch (key) {
    case 'instagram':
      return 'hover:text-rose-600 hover:border-rose-400';
    case 'youtube':
      return 'hover:text-red-600 hover:border-red-400';
    case 'facebook':
      return 'hover:text-blue-600 hover:border-blue-400';
    case 'twitter':
      return 'hover:text-stone-900 hover:border-stone-500';
    case 'linkedin':
      return 'hover:text-sky-700 hover:border-sky-400';
    case 'whatsapp':
      return 'hover:text-emerald-600 hover:border-emerald-400';
    case 'telegram':
      return 'hover:text-sky-600 hover:border-sky-400';
    default:
      return 'hover:text-emerald-700 hover:border-emerald-500';
  }
}

interface SocialMediaIconsProps {
  links?: SocialLink[];
  variant?: 'card' | 'compact' | 'footer';
  keyPrefix?: string;
}

export const SocialMediaIcons: React.FC<SocialMediaIconsProps> = ({
  links,
  variant = 'card',
  keyPrefix = 'soc',
}) => {
  const activeLinks = getActiveSocialLinks(links);

  if (activeLinks.length === 0) {
    return null;
  }

  if (variant === 'footer') {
    return (
      <div className="flex items-center flex-wrap gap-2.5 pt-2">
        {activeLinks.map((item) => (
          <a
            key={`${keyPrefix}-${item.id}`}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.platform}
            title={`Open ${item.platform}`}
            className={`w-8 h-8 rounded-lg bg-white border border-stone-200 shadow-xs flex items-center justify-center text-stone-600 transition-colors ${getSocialFooterHoverClass(
              item.icon,
              item.platform
            )}`}
          >
            {renderSocialBrandIcon(item.icon, item.platform, 'w-4 h-4')}
          </a>
        ))}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="flex items-center flex-wrap gap-2.5">
        {activeLinks.map((item) => {
          const styles = getSocialCardClasses(item.icon, item.platform);
          return (
            <a
              key={`${keyPrefix}-${item.id}`}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.platform}
              title={`Open ${item.platform}`}
              className={`group w-10 h-10 rounded-xl border flex items-center justify-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 ${styles.iconWrap}`}
            >
              {renderSocialBrandIcon(item.icon, item.platform, 'w-5 h-5')}
            </a>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      {activeLinks.map((item) => {
        const styles = getSocialCardClasses(item.icon, item.platform);
        return (
          <a
            key={`${keyPrefix}-${item.id}`}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${item.platform}`}
            title={`Open ${item.platform} (${item.href})`}
            className={`group flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-stone-200 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${styles.hoverBorder}`}
          >
            <div
              className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${styles.iconWrap}`}
            >
              {renderSocialBrandIcon(item.icon, item.platform, 'w-4 h-4')}
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-stone-900 truncate">
                {item.platform}
              </span>
            </div>
            <ExternalLink className="w-3 h-3 text-stone-400 group-hover:text-stone-700 shrink-0 transition-colors" />
          </a>
        );
      })}
    </div>
  );
};
