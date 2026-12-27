import type { ReactNode } from 'react';

export default function Card({ children, className = '', onClick }: {
  children: ReactNode; className?: string; onClick?: () => void;
}) {
  const classes = 'rounded-xl bg-white shadow-md p-5 lg:p-6 ' + className;
  return onClick
    ? <button type="button" className={classes + ' text-left hover:shadow-lg'} onClick={onClick}>{children}</button>
    : <div className={classes}>{children}</div>;
}
