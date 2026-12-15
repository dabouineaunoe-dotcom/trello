import { Inbox, Search } from 'lucide-react';
import { useState } from 'react';
import { Demo, Section } from './parts';
import styles from './UiKit.module.css';
import { BOARD_GRADIENTS } from '@/lib/backgrounds';
import { Button, Checkbox, ColorSwatch, DatePicker, EmptyState, InlineEdit, Input, Select, Switch, Textarea } from '@/ui';

const LABEL_COLORS = ['green', 'yellow', 'orange', 'red', 'purple', 'blue', 'sky', 'lime', 'pink', 'black'] as const;

export function FormsSection() {
  const [title, setTitle] = useState('Refonte du site vitrine');
  const [text, setText] = useState('La zone grandit avec son contenu.\nEssayez d’ajouter des lignes.');
  const [checks, setChecks] = useState({ a: true, b: false, done: true });
  const [overlay, setOverlay] = useState(true);
  return (
    <Section id="forms" title="Saisie" lead="Libellé au-dessus, aide ou erreur en dessous. L’édition en place garde la même typographie dans les deux états.">
      <div className={styles.grid}>
        <Demo label="Input">
          <div className={styles.column}>
            <Input label="Titre du tableau" placeholder="Ex. Lancement du site" hint="Visible par tous les membres." />
            <Input aria-label="Chercher" placeholder="Chercher une étiquette" iconLeft={<Search />} size="sm" />
            <Input label="Adresse du lien" defaultValue="http://exemple" error="L’adresse doit commencer par https://" />
          </div>
        </Demo>
        <Demo label="Textarea auto-dimensionnée et Select">
          <div className={styles.column}>
            <Textarea label="Commentaire" value={text} onChange={(e) => setText(e.target.value)} maxRows={6} />
            <Select
              label="Liste"
              defaultValue="doing"
              options={[
                { value: 'todo', label: 'À faire' },
                { value: 'doing', label: 'En cours' },
                { value: 'done', label: 'Terminé' },
              ]}
            />
          </div>
        </Demo>
        <Demo label="Checkbox et Switch">
          <div className={styles.column}>
            <Checkbox checked={checks.a} onChange={(a) => setChecks({ ...checks, a })} label="Rédiger le brief" strikeWhenChecked />
            <Checkbox checked={checks.b} onChange={(b) => setChecks({ ...checks, b })} label="Valider les maquettes" description="Échéance vendredi" strikeWhenChecked />
            <Checkbox checked={false} indeterminate onChange={() => undefined} label="Tout sélectionner" />
            <Checkbox shape="round" size="lg" checked={checks.done} onChange={(done) => setChecks({ ...checks, done })} label="Carte terminée" />
            <Switch checked={overlay} onChange={setOverlay} label="Afficher les événements de l’agenda" />
          </div>
        </Demo>
        <Demo label="InlineEdit — édition en place">
          <div className={styles.column}>
            <InlineEdit value={title} onSubmit={setTitle} ariaLabel="Titre" headingLevel={3} className={styles.inlineTitle} />
            <span className={styles.onGradient} data-surface="glass">
              <InlineEdit value={title} onSubmit={setTitle} ariaLabel="Titre du tableau" onGlass className={styles.inlineBoard} />
            </span>
            <p className={styles.caption}>Cliquez ou appuyez sur Entrée pour modifier ; Entrée enregistre, Échap annule.</p>
          </div>
        </Demo>
      </div>
    </Section>
  );
}

export function DataSection() {
  const [date, setDate] = useState<Date | null>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    d.setHours(10, 0, 0, 0);
    return d;
  });
  const [start] = useState(() => new Date());
  const [color, setColor] = useState<string>('purple');
  const [bg, setBg] = useState('aurora');
  return (
    <Section id="data" title="Dates, couleurs, états vides" lead="Le calendrier est entièrement navigable au clavier. Les états vides proposent toujours la suite.">
      <div className={styles.grid}>
        <Demo label="DatePicker — période et heure">
          <div className={styles.pickerFrame}>
            <DatePicker value={date} onChange={setDate} withTime rangeStart={start} />
          </div>
        </Demo>
        <Demo label="ColorSwatch — étiquettes et fonds">
          <div className={styles.column}>
            <div className={styles.row}>
              {LABEL_COLORS.map((c) => (
                <ColorSwatch key={c} color={`var(--label-${c}-base)`} checkColor={`var(--label-${c}-base-fg)`} label={c} selected={color === c} onSelect={() => setColor(c)} />
              ))}
            </div>
            <div className={styles.bgGrid}>
              {BOARD_GRADIENTS.map((g) => (
                <ColorSwatch key={g.key} shape="wide" color={`var(--board-gradient-${g.key})`} label={g.name} selected={bg === g.key} onSelect={() => setBg(g.key)} />
              ))}
            </div>
          </div>
        </Demo>
        <Demo label="EmptyState">
          <EmptyState
            title="Aucun tableau pour l’instant"
            description="Créez un tableau pour organiser votre premier projet."
            actions={
              <>
                <Button variant="primary">Créer un tableau</Button>
                <Button>Charger un exemple</Button>
              </>
            }
          />
        </Demo>
        <Demo label="EmptyState compact, avec icône">
          <EmptyState compact headingLevel={3} icon={<Inbox />} title="Rien dans les archives" description="Les cartes et listes archivées apparaîtront ici." />
        </Demo>
      </div>
    </Section>
  );
}
