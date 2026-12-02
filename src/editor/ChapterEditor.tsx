import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import UniqueID from "@tiptap/extension-unique-id";
import StarterKit from "@tiptap/starter-kit";
import type { Chapter } from "../ipc";

type Change = Partial<Pick<Chapter, "body" | "selection" | "title">>;

const extensions = [
  StarterKit.configure({ link: false, codeBlock: false, code: false }),
  UniqueID.configure({
    types: ["paragraph", "heading", "blockquote", "listItem", "horizontalRule"],
  }),
];

export function ChapterEditor({
  chapter,
  readOnly = false,
  markedQuotes = [],
  change,
  rename,
  count,
}: {
  chapter: Chapter;
  readOnly?: boolean;
  markedQuotes?: string[];
  change: (value: Change) => void;
  rename: (title: string) => void;
  count: (words: number) => void;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const latest = useRef({ change, count });
  const initial = useRef(chapter);
  const [title, setTitle] = useState(chapter.title);
  const [search, setSearch] = useState("");
  const [searchMessage, setSearchMessage] = useState("");
  const [fontSize, setFontSize] = useState(19);
  const restoring = useRef(true);

  useEffect(() => {
    latest.current = { change, count };
  }, [change, count]);

  const editor = useEditor({
    extensions,
    content: initial.current.body,
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: "manuscript",
        "aria-label": "Texto del capítulo",
        spellcheck: "false",
      },
    },
    onCreate: ({ editor }) => {
      const { from, to, scrollTop } = initial.current.selection;
      const limit = editor.state.doc.content.size - 1;
      if (from > 0 && to <= limit && !readOnly) {
        editor.commands.setTextSelection({ from, to });
      }
      if (scroll.current) scroll.current.scrollTop = scrollTop;
      restoring.current = false;
      latest.current.count(editor.getText().trim().match(/\S+/gu)?.length ?? 0);
    },
    onUpdate: ({ editor }) => {
      if (!readOnly) latest.current.change({ body: editor.getJSON() });
      latest.current.count(editor.getText().trim().match(/\S+/gu)?.length ?? 0);
    },
    onSelectionUpdate: ({ editor }) => {
      if (!restoring.current && !readOnly) {
        const { from, to } = editor.state.selection;
        latest.current.change({
          selection: {
            from,
            to,
            scrollTop: Math.round(scroll.current?.scrollTop ?? 0),
          },
        });
      }
    },
  });

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold") ?? false,
      italic: editor?.isActive("italic") ?? false,
      heading: editor?.isActive("heading", { level: 2 }) ?? false,
      list: editor?.isActive("bulletList") ?? false,
      quote: editor?.isActive("blockquote") ?? false,
    }),
  });

  const quoteKey = JSON.stringify(markedQuotes);
  useEffect(() => {
    if (
      !editor ||
      !globalThis.CSS?.highlights ||
      typeof Highlight === "undefined"
    )
      return;
    const quotes: string[] = JSON.parse(quoteKey);
    const decorate = () => {
      const ranges: Range[] = [];
      for (const quote of new Set(quotes)) {
        const matches: Range[] = [];
        for (const block of editor.view.dom.querySelectorAll(
          "p,h1,h2,h3,h4,h5,h6",
        )) {
          const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
          const segments: { node: Node; from: number; to: number }[] = [];
          let body = "";
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const from = body.length;
            body += node.textContent ?? "";
            segments.push({ node, from, to: body.length });
          }
          const offset = body.indexOf(quote);
          if (offset < 0) continue;
          if (body.indexOf(quote, offset + 1) >= 0) {
            matches.length = 0;
            break;
          }
          const start = segments.find(({ to }) => to > offset);
          const end = segments.find(({ to }) => to >= offset + quote.length);
          if (start && end) {
            const range = document.createRange();
            range.setStart(start.node, offset - start.from);
            range.setEnd(end.node, offset + quote.length - end.from);
            matches.push(range);
          }
        }
        if (matches.length === 1 && matches[0]) ranges.push(matches[0]);
      }
      CSS.highlights.set("scriba-issue", new Highlight(...ranges));
    };
    decorate();
    editor.on("transaction", decorate);
    return () => {
      editor.off("transaction", decorate);
      CSS.highlights.delete("scriba-issue");
    };
  }, [editor, quoteKey]);

  function findNext() {
    if (!editor || !search.trim()) return;
    const matches: { from: number; to: number }[] = [];
    const needle = search.toLocaleLowerCase("es");
    editor.state.doc.descendants((node, position) => {
      if (!node.text) return;
      const index = node.text.toLocaleLowerCase("es").indexOf(needle);
      if (index >= 0)
        matches.push({
          from: position + index,
          to: position + index + needle.length,
        });
    });
    const match =
      matches.find(({ from }) => from > editor.state.selection.from) ??
      matches[0];
    setSearchMessage(match ? "" : "Sin coincidencias");
    if (match)
      editor.chain().focus().setTextSelection(match).scrollIntoView().run();
  }

  return (
    <div className="chapter">
      {!readOnly && (
        <div className="editor-tools" aria-label="Formato">
          <button
            aria-label="Negrita"
            aria-pressed={active?.bold}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <b>N</b>
          </button>
          <button
            aria-label="Cursiva"
            aria-pressed={active?.italic}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <i>C</i>
          </button>
          <button
            aria-label="Encabezado"
            aria-pressed={active?.heading}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            H₂
          </button>
          <button
            aria-label="Lista"
            aria-pressed={active?.list}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            • Lista
          </button>
          <button
            aria-label="Cita"
            aria-pressed={active?.quote}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            ❝
          </button>
          <button
            aria-label="Separador"
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          >
            ―
          </button>
          <button
            aria-label="Deshacer"
            onClick={() => editor?.chain().focus().undo().run()}
          >
            ↶
          </button>
          <button
            aria-label="Rehacer"
            onClick={() => editor?.chain().focus().redo().run()}
          >
            ↷
          </button>
          <input
            aria-label="Buscar en el capítulo"
            type="search"
            placeholder="Buscar"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setSearchMessage("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") findNext();
            }}
          />
          <button onClick={findNext}>Buscar</button>
          <span role="status">{searchMessage}</span>
        </div>
      )}
      <div
        className="writing-scroll"
        ref={scroll}
        onScroll={() => {
          if (!editor || readOnly || restoring.current) return;
          const { from, to } = editor.state.selection;
          change({
            selection: {
              from,
              to,
              scrollTop: Math.round(scroll.current?.scrollTop ?? 0),
            },
          });
        }}
      >
        <div className="writing-sheet" style={{ fontSize }}>
          {readOnly ? (
            <h1>{chapter.title}</h1>
          ) : (
            <input
              className="chapter-title"
              aria-label="Título del capítulo"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => {
                const next = title.trim() || chapter.title;
                setTitle(next);
                if (next !== chapter.title) rename(next);
              }}
            />
          )}
          <EditorContent editor={editor} />
        </div>
      </div>
      <div className="editor-zoom">
        <button
          aria-label="Reducir tamaño de texto"
          onClick={() => setFontSize(Math.max(15, fontSize - 1))}
        >
          −
        </button>
        <span>{fontSize} px</span>
        <button
          aria-label="Aumentar tamaño de texto"
          onClick={() => setFontSize(Math.min(30, fontSize + 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}
