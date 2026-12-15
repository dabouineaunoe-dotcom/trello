import { Archive, Bell, Filter, Pencil, Plus, Share2, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Demo, Section } from './parts';
import styles from './UiKit.module.css';
import { Avatar, AvatarStack, Badge, Button, IconButton, Kbd, LabelChip, Logo, Skeleton, Spinner, Tabs, Tooltip } from '@/ui';

const SURFACES = ['--bg', '--bg-sunken', '--surface', '--surface-hover', '--surface-active', '--border', '--border-strong'];
const INKS = ['--text', '--text-secondary', '--text-muted', '--accent', '--accent-soft', '--success', '--warning', '--danger', '--info'];
const TYPE = [
  ['--text-3xl', 'Titre de page', true],
  ['--text-2xl', 'Titre de carte', true],
  ['--text-xl', 'Titre de modale', true],
  ['--text-lg', 'Titre de section', true],
  ['--text-md', 'Texte courant — Inter 14 px', false],
  ['--text-sm', 'Boutons, menus — 13 px', false],
  ['--text-xs', 'Libellés, badges — 12 px', false],
] as const;
const PEOPLE = [
  { id: '1', name: 'Camille Durand', color: '#d6497f' },
  { id: '2', name: 'Noé Martin', color: '#1f8f6b' },
  { id: '3', name: 'Inès Leroy', color: '#2f74d0' },
  { id: '4', name: 'Sacha Petit', color: '#c7641a' },
  { id: '5', name: 'Lou Bernard', color: '#8a4fd3' },
  { id: '6', name: '', color: '#0f8ea6' },
];

export function IdentitySection() {
  return (
    <Section id="identity" title="Identité" lead="Trois cartes en cascade, un dégradé indigo-violet, Plus Jakarta Sans pour les titres et Inter pour le texte.">
      <div className={styles.grid}>
        <Demo label="Logo">
          <Logo size={40} />
          <Logo variant="mark" size={40} />
          <span className={styles.onGradient}>
            <Logo tone="white" size={32} />
          </span>
        </Demo>
        <Demo label="Surfaces et bordures">
          <div className={styles.swatches}>
            {SURFACES.map((v) => (
              <span key={v} className={styles.token}>
                <i style={{ background: `var(${v})` }} />
                {v}
              </span>
            ))}
          </div>
        </Demo>
        <Demo label="Texte, accent, états">
          <div className={styles.swatches}>
            {INKS.map((v) => (
              <span key={v} className={styles.token}>
                <i style={{ background: `var(${v})` }} />
                {v}
              </span>
            ))}
          </div>
        </Demo>
        <Demo label="Échelle typographique">
          <div className={styles.typeScale}>
            {TYPE.map(([size, text, display]) => (
              <span key={size} style={{ fontSize: `var(${size})`, fontFamily: display ? 'var(--font-display)' : undefined, fontWeight: display ? 700 : 400, letterSpacing: display ? '-0.015em' : undefined }}>
                {text}
              </span>
            ))}
          </div>
        </Demo>
      </div>
    </Section>
  );
}

export function BasicsSection() {
  const [view, setView] = useState('board');
  const [tab, setTab] = useState('comments');
  const [starred, setStarred] = useState(true);
  return (
    <Section id="basics" title="Actions et repères" lead="Une seule action primaire par vue. Les variantes « verre » vivent sur les fonds de tableau.">
      <div className={styles.grid}>
        <Demo label="Button — variantes">
          <Button variant="primary" iconLeft={<Plus />}>
            Créer
          </Button>
          <Button>Secondaire</Button>
          <Button variant="subtle">Discret</Button>
          <Button variant="ghost">Fantôme</Button>
          <Button variant="danger" iconLeft={<Trash2 />}>
            Supprimer
          </Button>
        </Demo>
        <Demo label="Button — tailles et états">
          <Button size="sm">Petit</Button>
          <Button>Moyen</Button>
          <Button size="lg" variant="primary">
            Grand
          </Button>
          <Button loading variant="primary">
            Enregistrement
          </Button>
          <Button disabled>Désactivé</Button>
        </Demo>
        <Demo label="Sur un fond de tableau (verre)">
          <span className={styles.onGradient} data-surface="glass">
            <Button variant="glass" iconLeft={<Filter />}>
              Filtrer
            </Button>
            <Button variant="glass" pressed>
              Actif
            </Button>
            <IconButton variant="glass" label={starred ? 'Retirer des favoris' : 'Ajouter aux favoris'} icon={<Star fill={starred ? 'currentColor' : 'none'} />} pressed={starred} onClick={() => setStarred(!starred)} />
            <Tabs
              variant="glass"
              ariaLabel="Vue"
              value={view}
              onChange={setView}
              items={[
                { id: 'board', label: 'Tableau' },
                { id: 'table', label: 'Table' },
                { id: 'calendar', label: 'Calendrier' },
              ]}
            />
          </span>
        </Demo>
        <Demo label="IconButton et Tooltip">
          <IconButton label="Modifier" icon={<Pencil />} shortcut="E" />
          <IconButton label="Archiver" icon={<Archive />} variant="subtle" />
          <IconButton label="Partager" icon={<Share2 />} variant="solid" />
          <IconButton label="Ajouter" icon={<Plus />} variant="primary" round />
          <IconButton label="Notifications" icon={<Bell />} size="lg" />
          <Tooltip content="Une infobulle sur n’importe quel élément" side="top">
            <Button variant="ghost">Survolez-moi</Button>
          </Tooltip>
        </Demo>
        <Demo label="Tabs">
          <div className={styles.column}>
            <Tabs
              ariaLabel="Activité"
              value={tab}
              onChange={setTab}
              items={[
                { id: 'comments', label: 'Commentaires', count: 4 },
                { id: 'activity', label: 'Activité' },
                { id: 'archived', label: 'Archivés', disabled: true },
              ]}
            />
            <Tabs
              variant="segmented"
              ariaLabel="Période"
              value={view}
              onChange={setView}
              items={[
                { id: 'board', label: 'Jour' },
                { id: 'table', label: '3 jours' },
                { id: 'calendar', label: 'Semaine' },
              ]}
            />
          </div>
        </Demo>
        <Demo label="LabelChip — 10 teintes × 3 nuances">
          <div className={styles.column}>
            {(['light', 'base', 'dark'] as const).map((shade) => (
              <div key={shade} className={styles.row}>
                {(['green', 'yellow', 'orange', 'red', 'purple', 'blue', 'sky', 'lime', 'pink', 'black'] as const).map((c) => (
                  <LabelChip key={c} color={c} shade={shade} name={c === 'purple' ? 'Design' : c === 'red' ? 'Urgent' : ''} colorName={c} size="sm" />
                ))}
              </div>
            ))}
            <div className={styles.row}>
              <LabelChip color="green" name="Validé" />
              <LabelChip color="orange" name="En attente" shade="light" />
              <LabelChip color="blue" name="Technique" shade="dark" size="lg" />
              <LabelChip color="pink" name="Repliée" variant="pill" />
              <LabelChip color="sky" name="Repliée" variant="pill" />
            </div>
          </div>
        </Demo>
        <Demo label="Badge et Kbd">
          <Badge>Neutre</Badge>
          <Badge tone="accent">3 nouveautés</Badge>
          <Badge tone="success" icon={<Bell />}>
            Terminée
          </Badge>
          <Badge tone="warning">Demain</Badge>
          <Badge tone="danger">En retard</Badge>
          <Badge tone="info" variant="solid">
            Modèle
          </Badge>
          <Kbd>N</Kbd>
          <Kbd>Échap</Kbd>
        </Demo>
        <Demo label="Avatar, AvatarStack, attente">
          <Avatar name="Camille Durand" color="#d6497f" size="xs" />
          <Avatar name="Noé Martin" color="#1f8f6b" size="sm" />
          <Avatar name="Inès Leroy" color="#2f74d0" />
          <Avatar name="Sacha Petit" color="#c7641a" size="lg" />
          <Avatar name="" color="#0f8ea6" size="xl" />
          <AvatarStack people={PEOPLE} max={4} size="md" />
          <Spinner />
          <span className={styles.skeletons}>
            <Skeleton width="80%" />
            <Skeleton width="55%" />
          </span>
        </Demo>
      </div>
    </Section>
  );
}
