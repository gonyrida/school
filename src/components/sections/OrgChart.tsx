import { UserRound } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Language } from '@/hooks/useLanguage';
import { localizedLeaderText, type Leader, type LeaderStructure } from '@/types/leader';
import './OrgChart.css';

interface OrgChartProps {
  leaders: Leader[];
  variant: LeaderStructure;
  language: Language;
}

function PersonCard({ leader, language }: { leader: Leader; language: Language }) {
  const name = localizedLeaderText(leader.full_name, language);
  const position = localizedLeaderText(leader.position, language);

  return (
    <article className="org-chart-card">
      <div className="org-chart-photo-frame">
        {leader.image_url ? (
          <img src={leader.image_url} alt={name} loading="lazy" />
        ) : (
          <div className="org-chart-photo-placeholder" aria-hidden="true">
            <UserRound />
          </div>
        )}
      </div>
      <h3 className="org-chart-person-name">{name}</h3>
      <p className="org-chart-role">{position}</p>
    </article>
  );
}

export function OrgChart({ leaders, variant, language }: OrgChartProps) {
  const people = leaders
    .filter((leader) => leader.is_visible !== false && leader.structure === variant)
    .sort((a, b) => a.sort_order - b.sort_order);
  const root = people.find((leader) => leader.tier === 'root');
  const side = people.filter((leader) => leader.tier === 'side');
  const children = people.filter((leader) => leader.tier === 'child');
  const title = variant === 'board'
    ? 'រចនាសម្ព័ន្ធក្រុមប្រឹក្សាភិបាល'
    : 'រចនាសម្ព័ន្ធក្រុមប្រឹក្សានាយក';

  return (
    <section
      id={variant}
      className={`org-chart org-chart-${variant}`}
      aria-labelledby={`org-chart-title-${variant}`}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <h2 id={`org-chart-title-${variant}`} className="org-chart-title">{title}</h2>
      <div className="org-chart-layout">
        {root && (
          <div className="org-chart-root">
            <PersonCard leader={root} language={language} />
          </div>
        )}

        {variant === 'leadership' && side.length > 0 && (
          <ul className={`org-chart-sides org-chart-count-${side.length}`} aria-label="Leadership council side members">
            {side.map((leader) => (
              <li key={leader.id}>
                <PersonCard leader={leader} language={language} />
              </li>
            ))}
          </ul>
        )}

        {children.length > 0 && (
          <ul
            className={`org-chart-children org-chart-count-${children.length}`}
            aria-label={variant === 'board' ? 'Board members' : 'Leadership council members'}
            style={{ '--org-chart-count': children.length } as CSSProperties}
          >
            {children.map((leader) => (
              <li key={leader.id}>
                <PersonCard leader={leader} language={language} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
