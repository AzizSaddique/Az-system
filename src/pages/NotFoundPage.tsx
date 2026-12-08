import React from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Home } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4 py-12">
      <p className="text-xs font-semibold uppercase tracking-wider text-secondary mb-3">
        404 — Page Not Found
      </p>

      <h1 className="font-heading-xl text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
        This page doesn’t exist.
      </h1>

      <p className="text-sm sm:text-base text-on-surface-variant max-w-md mt-3 leading-relaxed">
        The link you followed may have moved or been mistyped. You can head back to the homepage or
        browse my projects.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm transition-colors btn-micro"
        >
          <Home className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <Link
          to="/projects"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-sm font-medium transition-colors btn-micro"
        >
          <Briefcase className="w-4 h-4" />
          <span>View Projects</span>
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
