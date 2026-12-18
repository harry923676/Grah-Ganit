import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  ArrowLeftToLine,
  ArrowRightFromLine,
  ChevronDown,
  ChevronRight,
  PanelsTopLeft,
  Search,
  X,
} from 'lucide-react';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { useGSAP } from '@gsap/react';

/**
 * Liquid Glass Expandable Sidebar.
 * MIT. Troy Lorents / Automate Flows.
 * A glass sidebar that expands from an icon rail into searchable, grouped navigation.
 * The link list scrolls between the header and account so both remain reachable in short frames.
 * Supports nested links, light and dark themes, and reduced motion.
 * CSS glass remains available when SVG backdrop displacement is unavailable.
 */

const clearNavigationGlass = {
  blur: 10,
  opacity: 0.14,
  saturation: 1.35,
  edge: 0.85,
  distortion: 20,
};

export type GlassSettings = {
  blur: number;
  opacity: number;
  saturation: number;
  tint: string;
  edge: number;
  distortion: number;
};

export type GlassNavItem = {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  badge?: string;
};

export type GlassSidebarItem = GlassNavItem & { children?: GlassNavItem[] };
export type GlassNavGroup = { label: string; items: GlassSidebarItem[] };

export type NavigationGlassProps = {
  glass?: Partial<GlassSettings>;
  theme?: 'light' | 'dark';
  accent?: string;
  motion?: boolean;
  effects?: { speed?: number };
  className?: string;
  style?: CSSProperties;
};

export type ExpandableGlassSidebarProps = NavigationGlassProps & {
  groups: GlassNavGroup[];
  activeId?: string;
  brand?: string;
  brandDetail?: string;
  brandIcon?: ReactNode;
  searchPlaceholder?: string;
  emptyText?: string;
  collapseLabel?: string;
  expandLabel?: string;
  closeLabel?: string;
  navId?: string;
  variant?: 'rail' | 'drawer';
  account?: {
    id?: string;
    name: string;
    detail: string;
    initials: string;
    icon?: ReactNode;
    href: string;
  };
  expanded?: boolean;
  defaultExpanded?: boolean;
  selectionLight?: number;
  onExpandedChange?: (expanded: boolean) => void;
  onClose?: () => void;
  onNavigate?: (item: GlassNavItem, event: MouseEvent<HTMLAnchorElement>) => void;
};

const clampEffect = (value = 1) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1.5, value)) : 1;

const range = (value: number | undefined, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

const navigationSpeed = (speed?: number) => range(speed, 1, 0.5, 2);

function isPlainNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.currentTarget.target !== '_blank'
  );
}

function useNavigationReducedMotion(motion: boolean) {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced || !motion;
}

const svgNamespace = 'http://www.w3.org/2000/svg';

function roundedDistance(
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
  radius: number,
) {
  const dx = Math.abs(x) - halfWidth + radius;
  const dy = Math.abs(y) - halfHeight + radius;
  return (
    Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
    Math.min(Math.max(dx, dy), 0) -
    radius
  );
}

function useNavigationRefraction(
  scope: RefObject<HTMLDivElement | null>,
  distortion: number,
) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  useEffect(() => {
    const root = scope.current;
    const svgBackdrop =
      typeof navigator !== 'undefined' &&
      /Chrome|Chromium|Edg/.test(navigator.userAgent) &&
      !/CriOS/.test(navigator.userAgent);
    if (
      !root ||
      distortion === 0 ||
      !svgBackdrop ||
      typeof CSS === 'undefined' ||
      !CSS.supports('backdrop-filter', 'url(#lens)')
    ) {
      return;
    }

    const preference = window.matchMedia(
      '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)',
    );
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('class', 'gn-filter-defs');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    const definitions = document.createElementNS(svgNamespace, 'defs');
    svg.append(definitions);
    root.append(svg);

    let frame = 0;
    const surfaces = Array.from(root.querySelectorAll<HTMLElement>('[data-gn-lens]'));
    const signatures = new Map<HTMLElement, string>();
    const clear = (surface: HTMLElement) => {
      surface.style.removeProperty('--gn-displacement');
      surface.style.removeProperty('--gn-lens-mask');
      signatures.delete(surface);
    };

    function build() {
      frame = 0;
      for (const [index, surface] of surfaces.entries()) {
        if (preference.matches || !surface.offsetWidth || !surface.offsetHeight) {
          clear(surface);
          continue;
        }
        const width = surface.offsetWidth;
        const height = surface.offsetHeight;
        const radius = Math.min(
          parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 26,
          width / 2,
          height / 2,
        );
        const signature = `${width}:${height}:${radius}`;
        if (signatures.get(surface) === signature) continue;

        const map = document.createElement('canvas');
        map.width = Math.min(224, Math.ceil(width / 2));
        map.height = Math.min(256, Math.ceil(height / 2));
        const ctx = map.getContext('2d');
        if (!ctx) continue;
        const image = ctx.createImageData(map.width, map.height);
        const bevel = Math.min(18, height / 4);
        const distance = (x: number, y: number) =>
          roundedDistance(x - width / 2, y - height / 2, width / 2, height / 2, radius);

        for (let row = 0; row < map.height; row++) {
          for (let column = 0; column < map.width; column++) {
            const x = ((column + 0.5) * width) / map.width;
            const y = ((row + 0.5) * height) / map.height;
            const d = distance(x, y);
            const bend = d < 0 ? Math.sin(Math.min(1, -d / bevel) * Math.PI) : 0;
            const dx = distance(x + 1, y) - distance(x - 1, y);
            const dy = distance(x, y + 1) - distance(x, y - 1);
            const length = Math.hypot(dx, dy) || 1;
            const pixel = (row * map.width + column) * 4;
            image.data[pixel] = 128 + (dx / length) * bend * 110;
            image.data[pixel + 1] = 128 + (dy / length) * bend * 110;
            image.data[pixel + 2] = 128;
            image.data[pixel + 3] = 255;
          }
        }

        ctx.putImageData(image, 0, 0);
        const filterId = `gn-optics-${id}-${index}`;
        const maskId = `${filterId}-boundary`;
        const filter = document.createElementNS(svgNamespace, 'filter');
        const lens = document.createElementNS(svgNamespace, 'feImage');
        const displacement = document.createElementNS(svgNamespace, 'feDisplacementMap');
        const attributes = (element: SVGElement, values: Record<string, string>) => {
          for (const [key, value] of Object.entries(values)) {
            element.setAttribute(key, value);
          }
        };
        attributes(filter, {
          id: filterId,
          x: '0',
          y: '0',
          width: '100%',
          height: '100%',
          'color-interpolation-filters': 'sRGB',
        });
        attributes(lens, {
          href: map.toDataURL(),
          width: '100%',
          height: '100%',
          preserveAspectRatio: 'none',
          result: 'lens',
        });
        attributes(displacement, {
          in: 'SourceGraphic',
          in2: 'lens',
          scale: String(distortion),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
        });
        filter.append(lens, displacement);
        definitions.querySelector(`#${filterId}`)?.remove();
        definitions.append(filter);

        definitions.querySelector(`#${maskId}`)?.remove();
        const bounds = document.createElementNS(svgNamespace, 'mask');
        const shape = document.createElementNS(svgNamespace, 'rect');
        attributes(bounds, {
          id: maskId,
          maskUnits: 'userSpaceOnUse',
          maskContentUnits: 'userSpaceOnUse',
          x: '0',
          y: '0',
          width: String(width),
          height: String(height),
        });
        attributes(shape, {
          width: String(width),
          height: String(height),
          rx: String(radius),
          fill: 'white',
        });
        bounds.append(shape);
        definitions.append(bounds);
        surface.style.setProperty('--gn-lens-mask', `url(#${maskId})`);
        surface.style.setProperty('--gn-displacement', `url(#${filterId})`);
        signatures.set(surface, signature);
      }
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(build);
    };
    const observer = new ResizeObserver(schedule);
    surfaces.forEach((surface) => observer.observe(surface));
    preference.addEventListener('change', schedule);
    root.addEventListener('glass:settled', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener('change', schedule);
      root.removeEventListener('glass:settled', schedule);
      surfaces.forEach(clear);
      svg.remove();
    };
  }, [scope, id, distortion]);
}

function NavigationGlass({
  glass,
  theme,
  accent,
  motion = true,
  className = '',
  style,
  children,
}: NavigationGlassProps & { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const material = clearNavigationGlass;
  const distortion = range(glass?.distortion, material.distortion, 0, 60);
  useNavigationRefraction(root, distortion);
  const materialStyle = {
    '--gn-blur': `${range(glass?.blur, material.blur, 0, 40)}px`,
    '--gn-opacity': range(glass?.opacity, material.opacity, 0.04, 0.95),
    '--gn-saturation': range(glass?.saturation, material.saturation, 0.5, 2),
    '--gn-edge': range(glass?.edge, material.edge, 0, 1),
    '--gn-bend': distortion / 60,
    ...(glass?.tint ? { '--gn-tint': glass.tint } : {}),
    ...(accent ? { '--gn-accent': accent } : {}),
    ...style,
  } as CSSProperties;
  return (
    <div
      ref={root}
      className={`gn-scope ${className}`}
      data-gn-theme={theme}
      data-motion={motion ? 'on' : 'off'}
      style={materialStyle}
    >
      {children}
    </div>
  );
}

gsap.registerPlugin(Flip, useGSAP);

export function LiquidGlassExpandableSidebar({
  groups,
  activeId,
  brand = 'Workspace',
  brandDetail,
  brandIcon,
  searchPlaceholder = 'Find a page',
  emptyText = 'No matching pages. Try another name.',
  collapseLabel = 'Collapse navigation',
  expandLabel = 'Expand navigation',
  closeLabel = 'Close navigation menu',
  navId,
  variant = 'rail',
  account,
  expanded: controlled,
  defaultExpanded = true,
  onExpandedChange,
  onClose,
  onNavigate,
  motion = true,
  selectionLight = 1,
  effects,
  ...material
}: ExpandableGlassSidebarProps) {
  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const [search, setSearch] = useState('');
  const [closedGroups, setClosedGroups] = useState<Set<string>>(() => new Set());
  const expanded = variant === 'drawer' ? true : (controlled ?? localExpanded);
  const query = expanded ? search.trim().toLowerCase() : '';
  const root = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const bodyId = useId();
  const flip = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const reduced = useNavigationReducedMotion(motion);
  const speed = navigationSpeed(effects?.speed);

  const filtered = groups.map((group) => ({
    label: group.label,
    items: group.items.filter(
      (item) =>
        item.label.toLowerCase().includes(query) ||
        item.children?.some((child) => child.label.toLowerCase().includes(query)),
    ),
  }));
  const hasResults = filtered.some((group) => group.items.length > 0);

  const toggle = () => {
    if (root.current && !reduced) flip.current = Flip.getState(root.current);
    if (controlled === undefined) setLocalExpanded(!expanded);
    onExpandedChange?.(!expanded);
  };
  const clearSearch = () => {
    setSearch('');
    input.current?.focus();
  };
  const toggleGroup = (id: string) => {
    setClosedGroups((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const navigate = (item: GlassNavItem, event: MouseEvent<HTMLAnchorElement>) => {
    if (isPlainNavigation(event)) onNavigate?.(item, event);
  };

  useEffect(() => {
    if (expanded) return;
    setSearch('');
    if (
      searchBox.current?.contains(document.activeElement) ||
      (body.current?.contains(document.activeElement) &&
        (document.activeElement instanceof HTMLButtonElement ||
          document.activeElement?.closest('.gn-sidebar-children')))
    ) {
      toggleButton.current?.focus();
    }
  }, [expanded]);

  useGSAP(
    () => {
      const snapshot = flip.current;
      flip.current = null;
      if (snapshot && root.current && !reduced) {
        Flip.from(snapshot, {
          targets: root.current,
          duration: 0.45 / speed,
          ease: 'power2.inOut',
          scale: false,
        });
      } else if (reduced && root.current) {
        Flip.killFlipsOf(root.current, true);
      }
    },
    { scope: root, dependencies: [expanded, reduced, speed] },
  );

  useGSAP(
    (context) => {
      const list = body.current;
      const light = marker.current;
      if (!list || !light) return;
      let tween: gsap.core.Tween | undefined;
      const updateScrollEdges = () => {
        const remaining = list.scrollHeight - list.clientHeight;
        list.dataset.scrollable = String(remaining > 1);
        list.dataset.scrollStart = String(list.scrollTop > 1);
        list.dataset.scrollEnd = String(remaining - list.scrollTop > 1);
      };
      const update = () => {
        updateScrollEdges();
        const selected = list.querySelector<HTMLElement>('[data-selected="true"]');
        tween?.kill();
        if (!selected) {
          light.style.opacity = '0';
          return;
        }
        let top = 0;
        for (
          let node: HTMLElement | null = selected;
          node && node !== list;
          node = node.offsetParent as HTMLElement | null
        ) {
          top += node.offsetTop;
        }
        const animate = !reduced && light.style.opacity === '1';
        const move = () => {
          tween = gsap.to(light, {
            y: top,
            height: selected.offsetHeight,
            opacity: 1,
            duration: animate ? 0.35 / speed : 0,
            ease: 'power2.out',
          });
        };
        if (typeof context.ignore === 'function') {
          context.ignore(move);
        } else {
          move();
        }
      };
      update();
      const resize = new ResizeObserver((entries) => {
        if (entries.some((entry) => entry.target === list)) update();
      });
      resize.observe(list);
      list.addEventListener('scroll', updateScrollEdges, { passive: true });
      return () => {
        resize.disconnect();
        list.removeEventListener('scroll', updateScrollEdges);
        tween?.kill();
      };
    },
    {
      scope: root,
      dependencies: [activeId, query, expanded, closedGroups, groups, reduced, speed],
      revertOnUpdate: true,
    },
  );

  const currentAccount = account?.id !== undefined && account.id === activeId;
  return (
    <NavigationGlass {...material} motion={motion}>
      <nav
        id={navId}
        className={`gn-sidebar ${variant === 'drawer' ? 'gn-sidebar-drawer' : ''}`}
        ref={root}
        data-expanded={expanded}
        aria-label={`${brand} navigation`}
        style={{ '--gn-strength': clampEffect(selectionLight) } as CSSProperties}
      >
        <div
          className="gn-sidebar-surface gn-material"
          data-gn-lens="sidebar"
          aria-hidden="true"
        />
        <div className="gn-sidebar-brand">
          <span className="gn-sidebar-mark" aria-hidden="true">
            {brandIcon ?? <PanelsTopLeft />}
          </span>
          {expanded && (
            <div className="gn-sidebar-brand-copy">
              <strong>{brand}</strong>
              {brandDetail && <small>{brandDetail}</small>}
            </div>
          )}
          {onClose ? (
            <button
              type="button"
              aria-label={closeLabel}
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              ref={toggleButton}
              aria-expanded={expanded}
              aria-controls={bodyId}
              aria-label={expanded ? collapseLabel : expandLabel}
              title={expanded ? collapseLabel : expandLabel}
              onClick={toggle}
            >
              {expanded ? (
                <ArrowLeftToLine aria-hidden="true" />
              ) : (
                <ArrowRightFromLine aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <div className="gn-sidebar-search" hidden={!expanded} ref={searchBox}>
          <Search aria-hidden="true" />
          <input
            ref={input}
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !search) return;
              event.preventDefault();
              event.stopPropagation();
              clearSearch();
            }}
          />
          {search && (
            <button type="button" aria-label="Clear search" onClick={clearSearch}>
              <X aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="gn-sidebar-body" ref={body} id={bodyId}>
          <div className="gn-sidebar-selection" ref={marker} aria-hidden="true" />
          {filtered
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <div className="gn-sidebar-group" key={group.label}>
                {expanded && <p>{group.label}</p>}
                <ul aria-label={group.label}>
                  {group.items.map((item) => {
                    const children = item.label.toLowerCase().includes(query)
                      ? item.children
                      : item.children?.filter((child) =>
                          child.label.toLowerCase().includes(query),
                        );
                    const open = expanded && (!!query || !closedGroups.has(item.id));
                    const childIsCurrent = item.children?.some(
                      (child) => child.id === activeId,
                    );
                    const current = item.id === activeId;
                    const currentBranch = childIsCurrent && !open;
                    const panelId = `${bodyId}-${encodeURIComponent(item.id)}`;
                    return (
                      <li key={item.id}>
                        <div className="gn-sidebar-row">
                          <a
                            href={item.href}
                            data-selected={current || !!currentBranch}
                            title={!expanded ? item.label : undefined}
                            aria-label={
                              item.badge ? `${item.label}, ${item.badge}` : item.label
                            }
                            aria-current={
                              current ? 'page' : currentBranch ? 'location' : undefined
                            }
                            onClick={(event) => navigate(item, event)}
                          >
                            <span className="gn-sidebar-icon" aria-hidden="true">
                              {item.icon}
                            </span>
                            <span className="gn-sidebar-label" aria-hidden="true">
                              {item.label}
                            </span>
                            {expanded && item.badge && (
                              <span className="gn-sidebar-badge" aria-hidden="true" />
                            )}
                          </a>
                          {expanded && !!children?.length && !query && (
                            <button
                              type="button"
                              className="gn-sidebar-disclosure"
                              aria-label={`${item.label} subpages`}
                              aria-expanded={open}
                              aria-controls={panelId}
                              onClick={() => toggleGroup(item.id)}
                            >
                              <ChevronDown aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        {!!children?.length && (
                          <ul className="gn-sidebar-children" id={panelId} hidden={!open}>
                            {children.map((child) => (
                              <li key={child.id}>
                                <a
                                  href={child.href}
                                  aria-current={
                                    child.id === activeId ? 'page' : undefined
                                  }
                                  data-selected={child.id === activeId}
                                  onClick={(event) => navigate(child, event)}
                                >
                                  <span className="gn-sidebar-icon" aria-hidden="true">
                                    {child.icon}
                                  </span>
                                  <span className="gn-sidebar-label">{child.label}</span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          <p
            role="status"
            className={hasResults ? 'gn-sr-only' : 'gn-sidebar-empty'}
          >
            {!hasResults &&
              (query ? emptyText : 'No pages available.')}
            {hasResults && query && 'Matching pages shown.'}
          </p>
        </div>

        {account && (
          <a
            className="gn-sidebar-account"
            href={account.href}
            aria-label={expanded ? undefined : account.name}
            title={!expanded ? account.name : undefined}
            aria-current={currentAccount ? 'page' : undefined}
            onClick={(event) => {
              if (account.id) {
                navigate(
                  {
                    id: account.id,
                    label: account.name,
                    href: account.href,
                    icon: null,
                  },
                  event,
                );
              }
            }}
          >
            <span className="gn-sidebar-avatar" aria-hidden="true">
              {account.icon ?? account.initials}
            </span>
            <span
              className="gn-sidebar-label"
              aria-hidden={!expanded || undefined}
            >
              <strong>{account.name}</strong> <small>{account.detail}</small>
            </span>
            {expanded && <ChevronRight aria-hidden="true" />}
          </a>
        )}
      </nav>
    </NavigationGlass>
  );
}

export default LiquidGlassExpandableSidebar;
