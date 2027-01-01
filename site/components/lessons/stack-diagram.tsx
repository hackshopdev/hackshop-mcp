import type { Pose } from "./stack-motion";
import s from "./StackChan.module.css";

// Orthographic projections split the two joints so that a move on one
// slider affects exactly one diagram. They work even with WebGL disabled.
export function StackDiagram({ pose, ja }: { pose: Pose; ja: boolean }) {
  return <div className={s.diagram} aria-hidden="true">
    <div>
      <svg viewBox="0 0 210 205" fill="none" stroke="#18352c" strokeWidth="2.5" strokeLinejoin="round">
        <circle cx="105" cy="102" r="92" strokeOpacity=".32" strokeDasharray="2 5" />
        <path d="M105 4V200M7 102H203" strokeOpacity=".3" />
        <path d="M60 46H150L160 60V151L146 166H110L105 160L100 166H64L50 151V60Z" fill="#64756f" />
        <g transform={`rotate(${-pose.pan} 105 102)`}>
          <rect x="49" y="43" width="112" height="118" rx="13" fill="#e8eee9" />
          <path d="M49 129H161" strokeOpacity=".6" />
          <rect x="59" y="152" width="92" height="9" rx="4" fill="#15251f" />
          <path d="M68 137H83M127 137H142" stroke="#526b66" strokeWidth="5" />
          <path d="M105 110V184M95 174L105 184L115 174" strokeWidth="5" strokeLinecap="round" />
        </g>
        <circle cx="105" cy="102" r="9" fill="#ff7a00" />
      </svg>
      <strong>{ja ? "上から見た左右の動き" : "Pan from above"}</strong>
    </div>
    <div>
      <svg viewBox="0 0 210 205" fill="none" stroke="#18352c" strokeWidth="2.5" strokeLinejoin="round">
        <circle cx="105" cy="102" r="92" strokeOpacity=".32" strokeDasharray="2 5" />
        <path d="M105 4V200M7 102H203" strokeOpacity=".3" />
        <rect x="54" y="159" width="112" height="20" rx="4" fill="#64756f" />
        <path d="M78 159V91H127V159Z" fill="#97aaa4" />
        <g transform={`rotate(${-pose.tilt} 105 102)`}>
          <path d="M53 56Q53 44 66 44H160Q171 44 171 55V143Q171 155 159 155H91Q53 155 53 114Z" fill="#e8eee9" />
          <path d="M139 44V155" strokeOpacity=".6" />
          <rect x="163" y="54" width="10" height="92" rx="4" fill="#15251f" />
          <path d="M115 102H191M181 92L191 102L181 112" strokeWidth="5" strokeLinecap="round" />
        </g>
        <circle cx="105" cy="102" r="9" fill="#ff7a00" />
      </svg>
      <strong>{ja ? "横から見た上下の動き" : "Tilt from the side"}</strong>
    </div>
  </div>;
}
