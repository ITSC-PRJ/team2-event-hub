import type { CSSProperties } from "react";
const covers = [
  ["#5936bd", "#9270fa", "#e7dfff"],
  ["#16409d", "#287fe1", "#acfbff"],
  ["#b53a5e", "#ee7554", "#fff2aa"],
  ["#084f5a", "#179886", "#bbffdf"],
  ["#9d346e", "#e46d99", "#ffe5bc"],
  ["#3a399e", "#588ce1", "#e2f6ff"],
  ["#005982", "#2ca7cb", "#ccfff8"],
  ["#a55015", "#ee924a", "#ffedb6"],
  ["#612b9e", "#a44bcd", "#ffd3fa"],
  ["#ac3c62", "#f27684", "#ffedb3"],
  ["#127461", "#39ad8b", "#edffc7"],
  ["#2c296d", "#675ac3", "#b9edff"],
];
function rays(n: number, w: number) {
  return Array.from({ length: n }, (_, i) => (
    <rect
      key={i}
      x={-w / 2}
      y="-59"
      width={w}
      height="37"
      rx={w / 2}
      transform={`rotate(${(i * 360) / n})`}
    />
  ));
}
export function Cover({ date, index }: { date: string; index: number }) {
  const [year, month, day] = date.split("-");
  const i = index % covers.length;
  const [a, b, c] = covers[i];
  return (
    <div className="cover" style={{ "--a": a, "--b": b, "--c": c } as CSSProperties}>
      <time dateTime={date} className="dateMark">
        <b>{day}</b>
        <span>
          THÁNG {month}
          <br />
          {year}
        </span>
      </time>
      <svg viewBox="0 0 165 96" aria-hidden>
        <circle cx="92" cy="52" r="77" fill="none" stroke="white" opacity=".18" />
        <circle cx="92" cy="52" r="62" fill="#ffffff10" />
        <g transform="translate(92 54) scale(.86)" fill="currentColor">
          {i === 0 && (
            <>
              <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
                <path d="M-14 65V-41 M-14 24C-14 2 26 15 26-15V-25" />
                <circle cx="-14" cy="-42" r="8" />
                <circle cx="26" cy="-30" r="8" />
                <circle cx="-14" cy="24" r="8" fill="#8261ef" />
              </g>
            </>
          )}
          {i === 1 && (
            <>
              <path
                d="M-24-24L-48 0L-24 24M24-24L48 0L24 24M10-39L-10 39"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}
          {i === 2 && (
            <>
              {rays(13, 12)}
              <circle r="14" fill="#fff" />
            </>
          )}
          {i === 3 && (
            <>
              <path d="M0 -48l47 25-47 25-47-25z" stroke="currentColor" fill="none" strokeWidth="2.8" />
              <path d="M0 -38l47 25-47 25-47-25z" stroke="currentColor" fill="none" strokeWidth="2.8" />
              <path d="M0 -28l47 25-47 25-47-25z" stroke="currentColor" fill="none" strokeWidth="2.8" />
              <path d="M0 -18l47 25-47 25-47-25z" stroke="currentColor" fill="none" strokeWidth="2.8" />
              <path d="M0 -8l47 25-47 25-47-25z" stroke="currentColor" fill="none" strokeWidth="2.8" />
              <path d="M0 2l47 25-47 25-47-25z" stroke="currentColor" fill="none" strokeWidth="2.8" />
            </>
          )}
          {i === 4 && (
            <>
              <g transform="rotate(-18)">
                <rect width="38" height="38" x="-41" y="-41" rx="8" />
                <circle cx="20" cy="-22" r="19" fill="white" />
                <path d="M-41 39L-3 3v36z" />
                <rect
                  x="1"
                  y="2"
                  rx="19"
                  width="51"
                  height="37"
                  fill="none"
                  strokeWidth="4"
                  stroke="currentColor"
                />
              </g>
            </>
          )}
          {i === 5 && (
            <>
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(0)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(15)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(30)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(45)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(60)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(75)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(90)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(105)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(120)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(135)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(150)"
              />
              <ellipse
                rx="27"
                ry="53"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                transform="rotate(165)"
              />
              <path d="M0-18Q0 0 18 0Q0 0 0 18Q0 0-18 0Q0 0 0-18" fill="white" />
            </>
          )}
          {i === 6 && (
            <>
              <rect rx="4" x="-52" y="22" width="8.5" height="108" />
              <rect rx="4" x="-40" y="5" width="8.5" height="108" />
              <rect rx="4" x="-28" y="-12" width="8.5" height="108" />
              <rect rx="4" x="-16" y="13" width="8.5" height="108" />
              <rect rx="4" x="-4" y="-23" width="8.5" height="108" />
              <rect rx="4" x="8" y="-12" width="8.5" height="108" />
              <rect rx="4" x="20" y="-36" width="8.5" height="108" />
              <rect rx="4" x="32" y="-9" width="8.5" height="108" />
              <rect rx="4" x="44" y="-54" width="8.5" height="108" />
            </>
          )}
          {i === 7 && (
            <>
              <path
                d="M0 46Q-39 1-39-13A39 39 0 1 1 39-13Q39 1 0 46ZM-14-13A14 14 0 1 0 14-13A14 14 0 1 0-14-13"
                fillRule="evenodd"
              />
            </>
          )}
          {i === 8 && (
            <>
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(0) scale(1.7)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(7) scale(1.52)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(14) scale(1.3399999999999999)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(21) scale(1.16)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(28) scale(0.98)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(35) scale(0.8)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(42) scale(0.6199999999999999)"
              />
              <rect
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="5"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                transform="rotate(49) scale(0.43999999999999995)"
              />
            </>
          )}
          {i === 9 && (
            <>
              <path d="M0-50Q6-5 49 0Q6 6 0 50Q-5 6-49 0Q-5-5 0-50M-37-45Q-35-30-20-28Q-35-26-37-11Q-39-26-54-28Q-39-30-37-45" />
            </>
          )}
          {i === 10 && (
            <>
              {rays(9, 21)}
              <circle r="20" fill="#facf72" />
            </>
          )}
          {i === 11 && (
            <>
              <path
                d="M-45-30h15v-15h15v15H15v-15H30v15H45v15H60V15H45V0H30v15H-30V0H-45V15H-60v-30h15zM-30-15V0h15v-15zm45 0V0h15v-15zm-45 30v15h-15V15zm60 0h15v15H30z"
                fillRule="evenodd"
              />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}
