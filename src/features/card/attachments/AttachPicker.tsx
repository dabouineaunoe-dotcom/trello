import { FileUp, Link2 } from 'lucide-react';
import { useRef, useState } from 'react';
import p from '../pickers/pickers.module.css';
import styles from './Attachments.module.css';
import { CardThumb, BoardThumb } from './LinkedThumb';
import { BoardSearchList, CardSearchList } from './SearchLists';
import { ACCEPTED_FILES, attachErrorMessage, formatBytes } from '../lib/files';
import { maxAttachmentBytes, uploadFile } from '../lib/upload';
import { parseFlowboardLink } from '@/lib/links';
import { actions, useCard } from '@/store';
import { Button, cx, Input, Tabs, toast } from '@/ui';

type Tab = 'link' | 'file' | 'card' | 'board';

function LinkTab({ cardId, onDone }: { cardId: string; onDone: () => void }) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const internal = parseFlowboardLink(url);
  const submit = () => {
    const result = actions.addLinkAttachment(cardId, { url, name });
    const message = attachErrorMessage(result);
    if (message) setError(message);
    else onDone();
  };
  return (
    <form
      className={p.stack}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Input
        label="Adresse"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setError(null);
        }}
        placeholder="https://… ou lien Flowboard #c-…"
        iconLeft={<Link2 />}
        inputMode="url"
        error={error ?? undefined}
        data-autofocus
      />
      {internal?.kind === 'card' ? <CardThumb cardId={internal.id} /> : null}
      {internal?.kind === 'board' ? <BoardThumb boardId={internal.id} /> : null}
      {internal ? (
        <p className={p.note}>Lien Flowboard reconnu : il sera joint comme {internal.kind === 'card' ? 'carte liée' : 'tableau lié'}.</p>
      ) : (
        <Input label="Libellé (facultatif)" value={name} onChange={(e) => setName(e.target.value)} placeholder="Texte affiché" maxLength={200} />
      )}
      <Button type="submit" variant="primary" fullWidth disabled={!url.trim()}>
        Joindre
      </Button>
    </form>
  );
}

function FileTab({ cardId, onDone }: { cardId: string; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const handle = async (files: FileList | null | undefined) => {
    const list = Array.from(files ?? []);
    if (list.length === 0) return;
    setBusy(true);
    let failure: string | null = null;
    for (const file of list) {
      const res = await uploadFile(cardId, file);
      if (!res.ok) failure = `${file.name} : ${res.message}`;
    }
    setBusy(false);
    setError(failure);
    if (!failure) {
      toast.success(list.length > 1 ? `${list.length} fichiers joints` : 'Fichier joint');
      onDone();
    }
  };
  return (
    <div className={p.stack}>
      <div
        className={cx(styles.drop, over && styles.dropOver)}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void handle(e.dataTransfer.files);
        }}
      >
        <FileUp aria-hidden />
        <span>Déposez une image ou un PDF ici</span>
        <Button variant="secondary" size="sm" loading={busy} onClick={() => ref.current?.click()}>
          Choisir un fichier
        </Button>
        <input ref={ref} type="file" multiple accept={ACCEPTED_FILES} className={styles.hidden} tabIndex={-1} aria-hidden onChange={(e) => void handle(e.target.files)} />
      </div>
      <p className={p.note}>Images (PNG, JPEG, GIF, WebP) et PDF, {formatBytes(maxAttachmentBytes())} au plus par fichier.</p>
      {error ? (
        <p className={p.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Popover « Joindre » : lien, fichier, carte liée, tableau lié. */
export function AttachPicker({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const card = useCard(cardId);
  const [tab, setTab] = useState<Tab>('link');
  if (!card) return null;
  const attachedCards = [card.id, ...card.attachments.filter((a) => a.kind === 'card').map((a) => a.refId ?? '')];
  const attachedBoards = card.attachments.filter((a) => a.kind === 'board').map((a) => a.refId ?? '');
  const report = (result: ReturnType<typeof actions.addCardAttachment>) => {
    const message = attachErrorMessage(result);
    if (message) toast.error(message);
    else onClose();
  };
  return (
    <div className={p.stack}>
      <Tabs
        variant="segmented"
        size="sm"
        fullWidth
        ariaLabel="Type de pièce jointe"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'link', label: 'Lien' },
          { id: 'file', label: 'Fichier' },
          { id: 'card', label: 'Carte' },
          { id: 'board', label: 'Tableau' },
        ]}
      />
      {tab === 'link' ? <LinkTab cardId={cardId} onDone={onClose} /> : null}
      {tab === 'file' ? <FileTab cardId={cardId} onDone={onClose} /> : null}
      {tab === 'card' ? <CardSearchList boardId={card.boardId} excludeIds={attachedCards} onPick={(id) => report(actions.addCardAttachment(cardId, id))} /> : null}
      {tab === 'board' ? <BoardSearchList excludeIds={attachedBoards} onPick={(id) => report(actions.addBoardAttachment(cardId, id))} /> : null}
    </div>
  );
}
