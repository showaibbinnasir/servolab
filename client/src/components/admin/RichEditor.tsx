'use client';

import { useRef, useState } from 'react';
import { EditorContent, Node, mergeAttributes, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import { TableKit } from '@tiptap/extension-table';
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { createLowlight, common } from 'lowlight';
import arduino from 'highlight.js/lib/languages/arduino';
import { pickFile, uploadToCloudinary, type UploadKind } from '@/lib/upload';
import { cx } from '@/lib/format';
import { Icon } from '@/components/Icon';

const lowlight = createLowlight(common);
lowlight.register({ arduino });

export const CODE_LANGUAGES = [
  ['arduino', 'Arduino'],
  ['cpp', 'C / C++'],
  ['python', 'Python'],
  ['javascript', 'JavaScript'],
  ['bash', 'Shell'],
  ['json', 'JSON'],
  ['yaml', 'YAML'],
  ['xml', 'XML / HTML'],
  ['plaintext', 'Plain text'],
] as const;

/** HTML5 video (for clips uploaded to Cloudinary). */
const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null }, poster: { default: null } };
  },
  parseHTML() {
    return [{ tag: 'video[src]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['video', mergeAttributes(HTMLAttributes, { controls: 'true', preload: 'metadata', playsinline: 'true' })];
  },
});

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  compact?: boolean;
  label?: string;
  id?: string;
};

export function RichEditor({ value, onChange, placeholder = 'Start writing…', compact, label, id }: Props) {
  const [upload, setUpload] = useState<{ kind: UploadKind; pct: number } | null>(null);
  const [error, setError] = useState('');
  const editorRef = useRef<Editor | null>(null);

  async function doUpload(file: File, kind: UploadKind) {
    const editor = editorRef.current;
    if (!editor) return;
    setError('');
    setUpload({ kind, pct: 0 });
    try {
      const res = await uploadToCloudinary(file, kind, (pct) => setUpload({ kind, pct }));
      if (kind === 'image') editor.chain().focus().setImage({ src: res.url, alt: file.name.replace(/\.[^.]+$/, '') }).run();
      else editor.chain().focus().insertContent({ type: 'video', attrs: { src: res.url } }).run();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUpload(null);
    }
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      CodeBlockLowlight.configure({ lowlight, defaultLanguage: 'arduino' }),
      Image.configure({ inline: false }),
      Video,
      Youtube.configure({ nocookie: true, modestBranding: true, width: 640, height: 360 }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TableKit.configure({ table: { resizable: true } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: { class: cx('rich tiptap', compact && 'compact rich-sm'), ...(id ? { id } : {}), ...(label ? { 'aria-label': label } : {}) },
      // Paste or drop an image file straight into the editor → uploads to Cloudinary
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
        if (!file) return false;
        doUpload(file, 'image');
        return true;
      },
      handleDrop: (_view, event) => {
        const file = Array.from((event as DragEvent).dataTransfer?.files || []).find((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
        if (!file) return false;
        event.preventDefault();
        doUpload(file, file.type.startsWith('video/') ? 'video' : 'image');
        return true;
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
    onCreate: ({ editor: e }) => {
      editorRef.current = e;
    },
  });

  return (
    <div className="overflow-clip rounded-lg border-[1.5px] border-line bg-white focus-within:border-ink">
      {editor && <Toolbar editor={editor} compact={compact} onUpload={(kind) => pickFile(`${kind}/*`).then((f) => f && doUpload(f, kind))} />}
      {upload && (
        <div className="flex items-center gap-3 border-b border-grid bg-paper px-3 py-2 font-mono text-xs">
          Uploading {upload.kind}… {upload.pct}%
          <div className="h-1.5 flex-1 rounded bg-grid"><div className="h-1.5 rounded bg-accent" style={{ width: `${upload.pct}%` }} /></div>
        </div>
      )}
      {error && <p role="alert" className="border-b border-grid bg-red-950/40 px-3 py-2 text-sm text-danger">{error}</p>}
      <EditorContent editor={editor} />
    </div>
  );
}

function Btn({ on, label, icon, text, onClick, disabled }: { on?: boolean; label: string; icon?: string; text?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx('flex h-8 min-w-8 items-center justify-center rounded px-1.5 font-mono text-[13px] font-bold disabled:opacity-30', on ? 'bg-ink text-paper' : 'hover:bg-grid')}
    >
      {icon ? <Icon name={icon} size={16} /> : text}
    </button>
  );
}

const Sep = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />;

function Toolbar({ editor, compact, onUpload }: { editor: Editor; compact?: boolean; onUpload: (k: UploadKind) => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive('heading', { level: 2 }) ? 'h2' : e.isActive('heading', { level: 3 }) ? 'h3' : e.isActive('heading', { level: 4 }) ? 'h4' : 'p',
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      lang: (e.getAttributes('codeBlock').language as string) || 'plaintext',
      center: e.isActive({ textAlign: 'center' }),
      right: e.isActive({ textAlign: 'right' }),
      table: e.isActive('table'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  function setLink() {
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link URL (leave empty to remove)', prev || 'https://');
    if (url === null) return;
    if (!url || url === 'https://') c().extendMarkRange('link').unsetLink().run();
    else c().extendMarkRange('link').setLink({ href: url }).run();
  }

  function addYoutube() {
    const url = window.prompt('YouTube video URL');
    if (url) c().setYoutubeVideo({ src: url }).run();
  }

  function addImageUrl() {
    const url = window.prompt('Image URL (https://…)');
    if (url) c().setImage({ src: url }).run();
  }

  return (
    <div role="toolbar" aria-label="Formatting" className="sticky top-[var(--editor-sticky-top,0px)] z-10 flex flex-wrap items-center gap-0.5 border-b border-grid bg-white px-2 py-1.5">
      {!compact && (
        <>
          <label className="sr-only" htmlFor={`blk-${editor.instanceId}`}>Text style</label>
          <select
            id={`blk-${editor.instanceId}`}
            value={s.block}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'p') c().setParagraph().run();
              else c().toggleHeading({ level: Number(v[1]) as 2 | 3 | 4 }).run();
            }}
            className="h-8 rounded border border-line bg-white px-1.5 text-sm"
          >
            <option value="p">Paragraph</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="h4">Heading 4</option>
          </select>
          <Sep />
        </>
      )}
      <Btn label="Bold (Ctrl+B)" text="B" on={s.bold} onClick={() => c().toggleBold().run()} />
      <Btn label="Italic (Ctrl+I)" text="I" on={s.italic} onClick={() => c().toggleItalic().run()} />
      <Btn label="Underline (Ctrl+U)" text="U" on={s.underline} onClick={() => c().toggleUnderline().run()} />
      <Btn label="Strikethrough" text="S" on={s.strike} onClick={() => c().toggleStrike().run()} />
      <Btn label="Inline code" text="</>" on={s.code} onClick={() => c().toggleCode().run()} />
      <Btn label="Link" icon="link" on={s.link} onClick={setLink} />
      <Sep />
      <Btn label="Bullet list" text="•" on={s.bullet} onClick={() => c().toggleBulletList().run()} />
      <Btn label="Numbered list" text="1." on={s.ordered} onClick={() => c().toggleOrderedList().run()} />
      <Btn label="Quote / tip" text="❝" on={s.quote} onClick={() => c().toggleBlockquote().run()} />
      <Btn label="Code block" text="{ }" on={s.codeBlock} onClick={() => c().toggleCodeBlock().run()} />
      {s.codeBlock && (
        <>
          <label className="sr-only" htmlFor={`lang-${editor.instanceId}`}>Code language</label>
          <select
            id={`lang-${editor.instanceId}`}
            value={s.lang}
            onChange={(e) => c().updateAttributes('codeBlock', { language: e.target.value }).run()}
            className="h-8 rounded border border-accent bg-accent-soft px-1.5 font-mono text-xs"
          >
            {CODE_LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </>
      )}
      {!compact && (
        <>
          <Sep />
          <Btn label="Align left" text="⇤" on={!s.center && !s.right} onClick={() => c().setTextAlign('left').run()} />
          <Btn label="Align center" text="↔" on={s.center} onClick={() => c().setTextAlign('center').run()} />
          <Btn label="Align right" text="⇥" on={s.right} onClick={() => c().setTextAlign('right').run()} />
        </>
      )}
      <Sep />
      <Btn label="Upload image" icon="image" onClick={() => onUpload('image')} />
      {!compact && <Btn label="Image from URL" text="URL" onClick={addImageUrl} />}
      <Btn label="Upload video" icon="video" onClick={() => onUpload('video')} />
      {!compact && <Btn label="Embed YouTube video" text="YT" onClick={addYoutube} />}
      {!compact && (
        <>
          <Btn label="Insert table" text="▦" on={s.table} onClick={() => c().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()} />
          {s.table && (
            <>
              <Btn label="Add row" text="+R" onClick={() => c().addRowAfter().run()} />
              <Btn label="Add column" text="+C" onClick={() => c().addColumnAfter().run()} />
              <Btn label="Delete row" text="−R" onClick={() => c().deleteRow().run()} />
              <Btn label="Delete column" text="−C" onClick={() => c().deleteColumn().run()} />
              <Btn label="Delete table" icon="trash" onClick={() => c().deleteTable().run()} />
            </>
          )}
          <Btn label="Divider" text="—" onClick={() => c().setHorizontalRule().run()} />
        </>
      )}
      <span className="ml-auto flex">
        <Btn label="Undo (Ctrl+Z)" text="↶" disabled={!s.canUndo} onClick={() => c().undo().run()} />
        <Btn label="Redo (Ctrl+Shift+Z)" text="↷" disabled={!s.canRedo} onClick={() => c().redo().run()} />
      </span>
    </div>
  );
}
