import { ArrowLeft } from 'lucide-react';
import { Section } from './parts';
import { BasicsSection, IdentitySection } from './SectionsBasics';
import { DataSection, FormsSection } from './SectionsForms';
import { OverlaysSection } from './SectionsOverlays';
import { BoardSpecimen } from './Specimens';
import styles from './UiKit.module.css';
import { ThemeButton } from '../AppShell/menus';
import { Button, Logo } from '@/ui';

/** Page de démonstration des primitives (`#ui-kit`, développement uniquement). */
export default function UiKitPage() {
  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Logo size={26} />
        <span className={styles.topTitle}>Kit d’interface</span>
        <span className={styles.grow} />
        <ThemeButton glass={false} />
        <Button iconLeft={<ArrowLeft />} onClick={() => (window.location.hash = '#home')}>
          Retour à l’application
        </Button>
      </header>
      <div className={styles.content}>
        <IdentitySection />
        <BasicsSection />
        <FormsSection />
        <DataSection />
        <OverlaysSection />
        <Section id="board" title="Liste, carte et glisser-déposer" lead="La référence visuelle du tableau : états repos, survol, focus, carte en main, emplacement de dépôt, liste cible.">
          <div className={styles.boardStage}>
            <BoardSpecimen />
          </div>
        </Section>
      </div>
    </div>
  );
}
