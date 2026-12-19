/**
 * Ayuda de las flechas («?» junto a pase, conducción, carrera y tiro):
 * explicada en tres pasos y con un ejemplo animado de cada flecha.
 */
import type { CSSProperties } from 'react';
import { Icon } from '../../ui/Icon';
import { msg, t } from '../../i18n';

type Kind = 'pass' | 'dribble' | 'run' | 'shot';

const ROWS: { kind: Kind; title: string; text: string }[] = [
  { kind: 'pass', title: msg('Pase'), text: msg('Arrastra desde el jugador que tiene el balón hasta un compañero. El balón viaja hasta él.') },
  { kind: 'dribble', title: msg('Conducción'), text: msg('Arrastra desde el jugador con balón hasta donde lo lleva. Se mueven los dos.') },
  { kind: 'run', title: msg('Carrera'), text: msg('Arrastra desde un jugador hasta donde corre, sin balón.') },
  { kind: 'shot', title: msg('Tiro'), text: msg('Arrastra desde quien tira hasta la portería.') },
];

const mv = (dx: number, dy: number) => ({ '--dx': `${dx}px`, '--dy': `${dy}px` }) as CSSProperties;

function Player({ x, y, color = '#dc2626' }: { x: number; y: number; color?: string }) {
  return <circle cx={x} cy={y} r="7" fill={color} stroke="#fff" strokeWidth="1.6" />;
}
function Ball({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="3.6" fill="#fff" stroke="#111827" strokeWidth="1.1" />;
}
function Head({ x, y, color = '#fff' }: { x: number; y: number; color?: string }) {
  return <path d={`M${x} ${y} l-6 -4 m6 4 l-6 4`} stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />;
}

/** Ejemplo animado (120×48): la flecha se ve mientras la ficha se mueve y luego se apaga. */
function Demo({ kind }: { kind: Kind }) {
  let scene: React.ReactNode;
  if (kind === 'pass')
    scene = (
      <>
        <g className="ah-arrow">
          <path d="M31 24 H86" stroke="#fff" strokeWidth="2" />
          <Head x={86} y={24} />
        </g>
        <Player x={20} y={24} />
        <Player x={98} y={24} />
        <g className="ah-mv" style={mv(57, 0)}>
          <Ball x={29} y={24} />
        </g>
      </>
    );
  else if (kind === 'dribble')
    scene = (
      <>
        <g className="ah-arrow">
          <path d="M32 24 q3 -5 6 0 t6 0 t6 0 t6 0 t6 0 t6 0 t6 0" stroke="#fff" strokeWidth="1.8" fill="none" />
          <Head x={83} y={24} />
        </g>
        <g className="ah-mv" style={mv(62, 0)}>
          <Player x={20} y={24} />
          <Ball x={29} y={24} />
        </g>
      </>
    );
  else if (kind === 'run')
    scene = (
      <>
        <g className="ah-arrow">
          <path d="M29 33 L88 15" stroke="#fff" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M88 15 l-7.1 -1.3 m7.1 1.3 l-4.8 5.4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
        <Player x={60} y={38} color="#2563eb" />
        <g className="ah-mv" style={mv(76, -22)}>
          <Player x={20} y={36} />
        </g>
      </>
    );
  else
    scene = (
      <>
        <rect x="108" y="13" width="8" height="22" fill="none" stroke="#fff" strokeWidth="1.6" />
        <g className="ah-arrow">
          <path d="M42 24 L101 20" stroke="#fde047" strokeWidth="2.6" />
          <path d="M101 20 l-6.6 -3.6 m6.6 3.6 l-6 4.4" stroke="#fde047" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </g>
        <Player x={28} y={24} />
        <g className="ah-mv fast" style={mv(72, -4.5)}>
          <Ball x={37} y={24.5} />
        </g>
      </>
    );
  return (
    <svg className="ah-demo" viewBox="0 0 120 48" width="120" height="48" aria-hidden="true">
      <rect x="0" y="0" width="120" height="48" rx="8" fill="#2f7d3a" />
      <line x1="60" y1="0" x2="60" y2="48" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      <g className="ah-scene">{scene}</g>
    </svg>
  );
}

export function ArrowsHelp({ animated, onClose }: { animated: boolean; onClose: () => void }) {
  return (
    <div className="st-sheet st-help" role="dialog" aria-label={t('Cómo usar las flechas')}>
      <div className="st-sheet-head">
        <strong>{t('Cómo usar las flechas')}</strong>
        <button className="st-btn" onClick={onClose} aria-label={t('Cerrar')}>
          <Icon name="x" />
        </button>
      </div>
      {!animated && <p className="ah-note">{t('Ahora la pizarra es estática: las flechas solo se dibujan. Elige «Con movimiento» y cada flecha moverá su ficha.')}</p>}
      <ol className="ah-steps">
        <li>{t('Toca una flecha: pase, conducción, carrera o tiro.')}</li>
        <li>{t('Arrastra desde el jugador hasta el destino.')}</li>
        <li>{t('Pulsa ▶ y mira la jugada.')}</li>
      </ol>
      <ul className="ah-list">
        {ROWS.map((r) => (
          <li key={r.kind}>
            <Demo kind={r.kind} />
            <div>
              <strong>{t(r.title)}</strong>
              <span>{t(r.text)}</span>
            </div>
          </li>
        ))}
      </ul>
      <h4>{t('Trucos')}</h4>
      <ul className="ah-tips">
        <li>{t('Las flechas que dibujas en el mismo momento ocurren a la vez: un pase y, mientras, el desmarque de un compañero.')}</li>
        <li>{t('Si sigues desde quien recibe el balón, la jugada pasa sola al momento siguiente.')}</li>
        <li>{t('Si pasas a un compañero que corre, el balón va a donde llega.')}</li>
        <li>{t('¿Te has equivocado? Borra la flecha (o deshaz) y su movimiento desaparece.')}</li>
      </ul>
    </div>
  );
}
