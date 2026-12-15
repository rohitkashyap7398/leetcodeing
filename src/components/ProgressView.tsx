import { ArrowRight, CheckCircle2, Star } from 'lucide-react';
import { calculateScoreSummary, getProblemPoints } from '../lib/scoring';
import type { Problem } from '../types/dsa';

interface ProgressViewProps {
  problems: Problem[];
  onOpenProblem: (problemId: string) => void;
  onCreateNew: () => void;
}

export function ProgressView({
  problems,
  onOpenProblem,
  onCreateNew,
}: ProgressViewProps) {
  const solvedList = problems.filter((p) => p.status === 'Solved');
  const unsolvedList = problems.filter((p) => p.status !== 'Solved');
  const scoreSummary = calculateScoreSummary(problems);

  return (
    <main className="flex-1 overflow-y-auto bg-transparent">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Solved Questions & Stars
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300/80 mt-1">
              Every question you solve adds points and stars to your profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-500 transition-colors cursor-pointer"
          >
            New Question
          </button>
        </div>

        {/* Points & Star Rank Summary */}
        <section className="bg-white/60 dark:bg-[#071316]/50 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Your Star Rank
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center gap-1"
                  aria-label={`${scoreSummary.tier.stars} out of 5 stars`}
                >
                  {[1, 2, 3, 4, 5].map((starIdx) => (
                    <Star
                      key={starIdx}
                      className={`w-5 h-5 ${
                        starIdx <= scoreSummary.tier.stars
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-slate-200/70 dark:text-white/15'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {scoreSummary.tier.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-6 tabular-nums">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Total Points
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {scoreSummary.totalPoints} pts
                </div>
              </div>
              <div
                className="h-9 w-px bg-slate-200/70 dark:bg-white/15"
                aria-hidden="true"
              />
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Stars Earned
                </div>
                <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1.5">
                  <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                  {scoreSummary.solvedStars}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-white/10">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>
                {scoreSummary.tier.nextPoints !== null
                  ? `Next star level at ${scoreSummary.tier.nextPoints} pts`
                  : 'Maximum 5★ rank achieved'}
              </span>
              <span>
                {scoreSummary.tier.nextPoints !== null
                  ? `${scoreSummary.totalPoints} / ${scoreSummary.tier.nextPoints} pts`
                  : `${scoreSummary.totalPoints} pts`}
              </span>
            </div>
            <div className="h-2 bg-slate-200/70 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all"
                style={{ width: `${scoreSummary.progressToNextPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Solved Questions List */}
        <section className="bg-white/60 dark:bg-[#071316]/50 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            Solved Questions ({solvedList.length})
          </h2>
          {solvedList.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No questions solved yet. Open a question, write your code, and click Submit to add it here.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/60 dark:divide-white/10">
              {solvedList.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {p.title}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums flex items-center gap-2">
                      <span>{p.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 dark:text-amber-400 font-medium inline-flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        +{getProblemPoints(p.difficulty)} pts
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProblem(p.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Remaining Questions */}
        {unsolvedList.length > 0 && (
          <section className="bg-white/60 dark:bg-[#071316]/50 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              To Solve ({unsolvedList.length})
            </h2>
            <div className="divide-y divide-slate-200/60 dark:divide-white/10">
              {unsolvedList.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {p.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {p.difficulty} · {getProblemPoints(p.difficulty)} pts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProblem(p.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Solve
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
