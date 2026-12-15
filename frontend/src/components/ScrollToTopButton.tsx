import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 320);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Volver arriba"
      title="Volver arriba"
      className="flex h-11 w-11 items-center justify-center rounded-full border border-black/15 bg-white text-black shadow-lg shadow-black/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:text-white"
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  );
}
