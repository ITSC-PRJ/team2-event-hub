import fixture from "../workshops.json";
import { notFound } from "next/navigation";
export default async function SamplePoster({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; v?: string }>;
}) {
  const { event: id, v } = await searchParams;
  const event = fixture.find((s) => s.event.id === id)?.event;
  if (!event) notFound();
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        background: "#f3f2fa",
        padding: 16,
      }}
    >
      <article
        style={{
          background:
            "radial-gradient(circle at 90% 4%,#9f79ff 0%, transparent 49%),linear-gradient(150deg,#402195,#180c39)",
          color: "white",
          position: "relative",
          isolation: "isolate",
          overflow: "hidden",
          width: "min(92vw,80vh,740px)",
          aspectRatio: "1",
          padding: "min(6vw,5vh)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontSize: "clamp(13px,2vmin,20px)",
        }}
      >
        <b style={{ letterSpacing: 3, color: v === "1" ? "#ae90df" : "#fff" }}>
          ITSC　/　{event.kind.toUpperCase()}
        </b>
        <svg
          viewBox="0 0 300 300"
          aria-hidden
          style={{ position: "absolute", zIndex: -1, top: "-15%", right: "-17%", width: "77%" }}
        >
          {Array.from({ length: 21 }, (_, i) => (
            <ellipse
              key={i}
              cx="150"
              cy="150"
              rx={60 + i * 3}
              ry="136"
              transform={"rotate(" + i * 7 + " 150 150)"}
              fill="none"
              stroke="#bbffee"
              strokeWidth=".9"
              opacity=".64"
            />
          ))}
        </svg>
        <h1
          style={{
            fontSize: "clamp(25px,6.3vmin,62px)",
            letterSpacing: "-.04em",
            width: "87%",
            lineHeight: 1.05,
            fontWeight: 800,
            textShadow: "0 2px 16px #301365",
          }}
        >
          {event.title}
        </h1>
        <div>
          <b style={{ color: "#9bfed9" }}>
            {event.start_time}　/　{event.event_date.split("-").reverse().join(".")}
          </b>
          <p>{event.location}</p>
        </div>
        <small>Ấn phẩm mẫu　·　V{Number(v) || 1}</small>
      </article>
    </main>
  );
}
