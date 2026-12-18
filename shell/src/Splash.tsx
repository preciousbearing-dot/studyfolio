/* The first thing on screen: the gold book, the name written in, the tagline and a gold progress line. */
import { BOOK } from './art';

const NAME = 'StudyFolio';

export function Splash({ leaving, onTap }: { leaving: boolean; onTap: () => void }) {
  return (
    <div className={'sh-splash' + (leaving ? ' out' : '')} onClick={onTap} role="img" aria-label="StudyFolio. Think clearly. Learn deeply.">
      <div className="sh-splash-glow" aria-hidden="true" />
      <div className="sh-splash-mid">
        <div className="sh-splash-book">
          <img src={BOOK} alt="" draggable={false} />
          <div className="sh-splash-shine" style={{ WebkitMaskImage: `url(${BOOK})`, maskImage: `url(${BOOK})` }} aria-hidden="true" />
        </div>
        <h1 className="sh-splash-name" aria-hidden="true">
          {NAME.split('').map((ch, i) => (
            <span key={i} className={i >= 5 ? 'gold' : ''} style={{ animationDelay: `${(0.35 + i * 0.06).toFixed(2)}s` }}>
              {ch}
            </span>
          ))}
        </h1>
        <div className="sh-splash-rule" aria-hidden="true">
          <i />
          <b />
          <i />
        </div>
        <p className="sh-splash-tag">Think clearly. Learn deeply.</p>
      </div>
      <div className="sh-splash-foot" aria-hidden="true">
        <div className="sh-splash-bar">
          <i />
        </div>
        <span>Study anywhere</span>
      </div>
    </div>
  );
}
