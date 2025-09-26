"use client";

import React from "react";

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number };

const Svg = ({ children, size = 18, ...rest }: IconProps & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
    {children}
  </svg>
);

export const OverviewIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="4" y="4" width="6" height="6" rx="1.5"/>
    <rect x="14" y="4" width="6" height="6" rx="1.5"/>
    <rect x="4" y="14" width="6" height="6" rx="1.5"/>
    <rect x="14" y="14" width="6" height="6" rx="1.5"/>
  </Svg>
);

export const AccountsIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="6" width="18" height="12" rx="3"/>
    <path d="M7 10h5"/>
  </Svg>
);

export const TransactionsIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M7 7h10l-3-3"/>
    <path d="M17 17H7l3 3"/>
  </Svg>
);

export const BudgetIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="4" y="6" width="16" height="12" rx="2"/>
    <circle cx="15" cy="12" r="2"/>
  </Svg>
);

export const InvestmentsIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 16l4-4 3 3 6-7"/>
    <path d="M20 20H4"/>
  </Svg>
);

export const RulesIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 3v18"/>
    <path d="M7 9h6"/>
    <path d="M11 15H5"/>
  </Svg>
);

export const CategoriesIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3 8l9-5 9 5-9 5-9-5z"/>
    <path d="M3 16l9 5 9-5"/>
  </Svg>
);

export const SettingsIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>
    <path d="M2 12h3M19 12h3M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>
  </Svg>
);


