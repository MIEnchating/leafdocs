import { BlockNoteSchema } from "@blocknote/core";
import { createReactBlockSpec } from "@blocknote/react";
import { calloutLabels, calloutTones, isCalloutTone } from "@/lib/callouts";
import { CalloutIcon } from "../callout-icon";

const callout = createReactBlockSpec({
  type: "callout",
  propSchema: { tone: { default: "note", values: calloutTones } },
  content: "inline",
}, {
  render: ({ block, editor, contentRef }) => (
    <div className="document-callout editor-callout" data-tone={block.props.tone}>
      <span className="callout-mark" contentEditable={false}><CalloutIcon tone={block.props.tone} /></span>
      <div className="callout-content">
        {editor.isEditable && <select aria-label="提示块类型" className="callout-tone-select" contentEditable={false} value={block.props.tone}
          onKeyDown={event => event.stopPropagation()}
          onChange={event => {
            const tone = event.target.value;
            if (isCalloutTone(tone)) editor.updateBlock(block, { props: { tone } });
          }}>
          {calloutTones.map(tone => <option key={tone} value={tone}>{calloutLabels[tone]}</option>)}
        </select>}
        <div ref={contentRef} />
      </div>
    </div>
  ),
  toExternalHTML: ({ block, contentRef }) => <aside data-leafdocs-callout={block.props.tone} ref={contentRef} />,
  parse: element => {
    const tone = element.getAttribute("data-leafdocs-callout");
    return isCalloutTone(tone) ? { tone } : undefined;
  },
});

export const editorSchema = BlockNoteSchema.create().extend({ blockSpecs: { callout: callout() } });
