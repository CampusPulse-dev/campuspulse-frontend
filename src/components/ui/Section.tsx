import { useId, type ReactNode } from 'react';
import styles from './Section.module.css';
export function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  /** Optional control aligned with the heading, such as "Mark all as read". */
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={id}>
      {action ? (
        <div className={styles.header}>
          <h2 id={id}>{title}</h2>
          {action}
        </div>
      ) : (
        <h2 id={id}>{title}</h2>
      )}
      {description ? <p className={styles.description}>{description}</p> : null}
      <div>{children}</div>
    </section>
  );
}
