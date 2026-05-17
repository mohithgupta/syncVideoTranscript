import { usePlayerStore } from '../../store/usePlayerStore';
import styles from './ControlsPanel.module.css';

export function ControlsPanel() {
  const padding = usePlayerStore((s) => s.padding);
  const borderRadius = usePlayerStore((s) => s.borderRadius);
  const setPadding = usePlayerStore((s) => s.setPadding);
  const setBorderRadius = usePlayerStore((s) => s.setBorderRadius);

  return (
    <div className={styles.panel}>
      <div className={styles.control}>
        <label className={styles.label}>Padding</label>
        <div className={styles.sliderRow}>
          <span className={styles.value}>{String(padding).padStart(2, '0')}</span>
          <input
            type="range"
            min={0}
            max={32}
            step={1}
            value={padding}
            onChange={(e) => setPadding(Number(e.target.value))}
            className={styles.slider}
          />
          <span className={styles.value}>32</span>
        </div>
      </div>
      <div className={styles.control}>
        <label className={styles.label}>Rounding</label>
        <div className={styles.sliderRow}>
          <span className={styles.value}>{String(borderRadius).padStart(2, '0')}</span>
          <input
            type="range"
            min={0}
            max={32}
            step={1}
            value={borderRadius}
            onChange={(e) => setBorderRadius(Number(e.target.value))}
            className={styles.slider}
          />
          <span className={styles.value}>32</span>
        </div>
      </div>
    </div>
  );
}
