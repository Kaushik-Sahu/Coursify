import { FALLBACK_COURSE_IMAGE, formatPrice } from '../utils/format';

export function Card({ title, imageLink, price, buttons, badge, creatorName }) {
  return (
    <div className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 w-full flex flex-col overflow-hidden text-left">
      <div className="relative overflow-hidden aspect-video bg-slate-100 dark:bg-slate-800">
        <img
          src={imageLink || FALLBACK_COURSE_IMAGE}
          alt={title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = FALLBACK_COURSE_IMAGE;
          }}
          className="object-cover w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
        />
        {badge && (
          <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-sm px-2.5 py-1 rounded-full text-[11px] font-semibold text-white">
            {badge}
          </div>
        )}
        {price !== undefined && (
          <div className="absolute top-3 right-3 bg-white/95 dark:bg-slate-900/90 backdrop-blur-sm px-2.5 py-1 rounded-full text-xs font-bold text-slate-900 dark:text-white shadow-sm">
            {formatPrice(price)}
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
          {title}
        </h3>

        {creatorName && (
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-[10px] font-bold shrink-0">
              {creatorName.charAt(0).toUpperCase()}
            </span>
            <span className="truncate">{creatorName}</span>
          </p>
        )}

        {buttons?.length > 0 && (
          <div
            className={`grid gap-2 mt-auto pt-4 ${
              buttons.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            {buttons.map((button, index) => {
              const isFullRow = buttons.length === 3 && index === 0;
              const isPrimary = button.variant === 'primary' || (!button.variant && index === buttons.length - 1);
              const isDanger = button.variant === 'danger';

              return (
                <button
                  key={button.text}
                  type="button"
                  onClick={button.onClick}
                  disabled={button.disabled}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                    isFullRow ? 'col-span-2' : ''
                  } ${
                    isDanger
                      ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-950/70'
                      : isPrimary
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-600/15'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {button.text}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
