import { GradientText } from "../ui/GradientText";
import { RevealText } from "../ui/RevealText";
import { fullStyle, styleCss } from "../../lib/textStyle";

// Phase 27: the words of a text block with the look the owner chose.
// Used on the page and in the editor preview.
export function StyledText({ as: Tag = "p", className, body, style }) {
  const s = fullStyle(style);
  const words =
    s.reveal === "none" ? (
      body
    ) : (
      <RevealText
        key={`${s.reveal}-${s.reveal_mode}-${s.reveal_effect}`}
        body={body}
        splitBy={s.reveal}
        mode={s.reveal_mode}
        effect={s.reveal_effect}
      />
    );
  return (
    <Tag className={`${className} pb-styled`} dir="auto" style={styleCss(style)}>
      {s.gradient ? (
        <GradientText
          className={s.reveal === "none" ? "" : "gradient-text--pieces"}
          colors={s.colors}
          variant={s.variant}
          animationSpeed={s.speed}
          angle={s.angle}
          glow={s.reveal === "none" ? s.glow : 0}
        >
          {words}
        </GradientText>
      ) : (
        words
      )}
    </Tag>
  );
}
