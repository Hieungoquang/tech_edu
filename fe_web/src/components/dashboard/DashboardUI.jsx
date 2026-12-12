import React from 'react';
import { Link } from 'react-router-dom';

export function PageHeader({ title, description, actions }) {
  return (
    <div className="td-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  );
}

export function StatCard({ icon, label, value, sub, tone = 'primary', to = null }) {
  const tones = {
    primary: { bg: '#FFF4EB', color: '#F58B35' },
    info: { bg: '#EFF6FF', color: '#2563EB' },
    success: { bg: '#ECFDF5', color: '#16A34A' },
    warning: { bg: '#FFFBEB', color: '#D97706' },
    error: { bg: '#FEF2F2', color: '#DC2626' },
    purple: { bg: '#F5F3FF', color: '#7C3AED' },
  };
  const palette = tones[tone] || tones.primary;

  const content = (
    <div className="td-stat-card" style={{ height: '100%' }}>
      <div className="td-stat-top">
        <span className="td-stat-label">{label}</span>
        <span className="td-stat-icon" style={{ background: palette.bg, color: palette.color }}>
          <i className={`fa-solid ${icon}`} />
        </span>
      </div>
      <div className="td-stat-value">{value}</div>
      {sub && <div className="td-stat-sub">{sub}</div>}
    </div>
  );

  if (to) {
    return (
      <Link to={to} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
        {content}
      </Link>
    );
  }
  return content;
}

export function ChartCard({ title, icon, iconColor = '#F58B35', action, children }) {
  return (
    <div className="td-card">
      <div className="td-card-header">
        <h3>
          {icon && <i className={`fa-solid ${icon}`} style={{ color: iconColor }} />}
          <span>{title}</span>
        </h3>
        {action}
      </div>
      <div className="td-card-body">{children}</div>
    </div>
  );
}

export function StatusBadge({ tone = 'neutral', icon, children }) {
  return (
    <span className={`td-badge ${tone}`}>
      {icon && <i className={`fa-solid ${icon}`} style={{ fontSize: 10 }} />}
      {children}
    </span>
  );
}

export function QuickActions({ items = [] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
      {items.map((item, idx) => (
        <Link
          key={idx}
          to={item.to}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '11px 14px',
            borderRadius: 10,
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            textDecoration: 'none',
            color: '#172B3A',
            fontWeight: 600,
            fontSize: 13,
            transition: 'all 0.15s ease',
          }}
        >
          <span
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: item.bg || '#FFF4EB',
              color: item.color || '#F58B35',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <i className={`fa-solid ${item.icon}`} />
          </span>
          <span style={{ lineHeight: 1.3 }}>{item.label}</span>
        </Link>
      ))}
    </div>
  );
}

export function EmptyState({ icon = 'fa-inbox', title = 'Chưa có dữ liệu', description = '', action = null }) {
  return (
    <div className="td-empty">
      <div className="td-empty-icon">
        <i className={`fa-solid ${icon}`} />
      </div>
      <div style={{ fontWeight: 700, fontSize: 14.5, color: '#172B3A', marginBottom: 4 }}>{title}</div>
      {description && <div style={{ fontSize: 13, color: '#64748B', maxWidth: 360, margin: '0 auto 12px' }}>{description}</div>}
      {action}
    </div>
  );
}

export function ErrorState({ message = 'Không thể tải dữ liệu.', onRetry = null }) {
  return (
    <div className="td-card" style={{ padding: 32, textAlign: 'center', borderColor: '#FECACA', background: '#FEF2F2' }}>
      <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: 28, color: '#DC2626', marginBottom: 10 }} />
      <div style={{ fontWeight: 700, color: '#991B1B', marginBottom: 6 }}>Đã xảy ra lỗi</div>
      <div style={{ fontSize: 13.5, color: '#B91C1C', marginBottom: onRetry ? 16 : 0 }}>{message}</div>
      {onRetry && (
        <button type="button" className="btn btn-sm btn-primary" onClick={onRetry}>
          <i className="fa-solid fa-rotate-right" style={{ marginRight: 6 }} />
          Thử lại
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ cards = 6, rows = 4 }) {
  return (
    <div>
      <div className="td-stats-grid">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="td-stat-card">
            <div className="td-skeleton" style={{ height: 14, width: '55%' }} />
            <div className="td-skeleton" style={{ height: 32, width: '40%' }} />
            <div className="td-skeleton" style={{ height: 12, width: '80%' }} />
          </div>
        ))}
      </div>
      <div className="td-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="td-skeleton" style={{ height: 40, width: '100%' }} />
        ))}
      </div>
    </div>
  );
}
