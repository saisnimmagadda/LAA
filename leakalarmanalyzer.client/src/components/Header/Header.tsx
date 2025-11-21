import React, { useMemo, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import './Header.css';

const routeTitleMap: Record<string, string> = {
  '/grid': 'Leak Alarms Analysis',
};

function toTitleFromPath(pathname: string): string {
  if (routeTitleMap[pathname]) return routeTitleMap[pathname];
  const last = pathname.split('/').filter(Boolean).pop() || '';
  if (!last) return 'Dashboard';
  return last
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

const Header: React.FC = () => {
  const location = useLocation();

  const title = useMemo(() => {
    const stateTitle = (location.state as any)?.title as string | undefined;
    return stateTitle || toTitleFromPath(location.pathname);
  }, [location.pathname, location.state]);

  // useEffect(() => {
  //   document.title = `${title} • Midstream AI`;
  // }, [title]);

  return (
    <div className="app-header" role="banner">
      <h1 className="app-header__title">{title}</h1>
    </div>
  );
};

export default Header;


