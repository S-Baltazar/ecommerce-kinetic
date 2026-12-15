import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  CreditCard,
  Mail,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { fetchProducts } from "../api/products";
import { extractApiError } from "../api/client";
import HalftoneReveal from "../components/HalftoneReveal";
import { NeoTokyoGrid } from "../components/NeoTokyoGrid";
import { ProductCard } from "../components/ProductCard";
import { ProductCarousel } from "../components/ProductCarousel";
import type { Product } from "../types";

const CATEGORIES = [
  "All",
  "PCs Armadas",
  "Notebooks",
  "Sillas Gamer",
  "Procesadores",
  "Motherboards",
  "Placas de Video",
  "Memorias RAM",
  "Almacenamiento",
  "Fuentes",
  "Gabinetes y Cooling",
  "Monitores",
  "Periféricos",
];

interface LowerPromoBanner {
  badge: string;
  title: string;
  subtitle: string;
  cta: string;
  category: string;
  image: string;
}

const LOWER_PROMO_BANNERS: LowerPromoBanner[] = [
  {
    badge: "BLACKWELL & RDNA 4",
    title: "Placas de Video",
    subtitle: "RTX 5060 Ti GDDR7 y Radeon RX 9070 16GB para 1440p y 4K.",
    cta: "Ver placas",
    category: "Placas de Video",
    image: "/images/banner-gpus.jpg",
  },
  {
    badge: "TESTEADAS EN LAB",
    title: "PCs Armadas Gamer",
    subtitle: "Ryzen 9600X + RTX 5060 listas para jugar con cajas originales.",
    cta: "Ver PCs armadas",
    category: "PCs Armadas",
    image: "/images/banner-pcs.jpg",
  },
  {
    badge: "HASTA 12 CUOTAS",
    title: "Notebooks Pro",
    subtitle: "ASUS ROG, TUF y Lenovo LOQ de 144Hz a 240Hz.",
    cta: "Explorar",
    category: "Notebooks",
    image: "/images/banner-notebooks.jpg",
  },
  {
    badge: "FAST IPS · HDR",
    title: "Monitores Gamer",
    subtitle: "Samsung Odyssey y ViewSonic de 144Hz a 300Hz.",
    cta: "Ver monitores",
    category: "Monitores",
    image: "/images/banner-monitores.jpg",
  },
  {
    badge: "SOPORTE HASTA 150 KG",
    title: "Sillas Gamer",
    subtitle: "Corsair y Cooler Master ergonómicas con apoyabrazos 4D.",
    cta: "Ver sillas",
    category: "Sillas Gamer",
    image: "/images/banner-sillas.jpg",
  },
];

const CATALOG_INLINE_BANNERS = [
  {
    badge: "ESPECIAL AMD · SOCKET AM4 & AM5",
    title: "EXPLORÁ LAS MEJORES OFERTAS DE RYZEN",
    subtitle: "Desde Ryzen 5 4500 hasta Ryzen 7 7800X3D con precio especial por transferencia.",
    cta: "Ver ofertas Ryzen",
    category: "Procesadores",
    query: "Ryzen",
    image:
      "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-7-7800x3d-5-0ghz-turbo-am5-no-incluye-cooler-14664-general-56e3ca6a-grn.jpg",
    gradient: "from-[#1a0b0e] via-[#2b0f14] to-[#09090b]",
  },
  {
    badge: "OFERTAS NAVIDEÑAS AMD & NVIDIA",
    title: "OFERTAS NAVIDEÑAS EN PLACAS DE VIDEO",
    subtitle: "Radeon RX 9060 XT, RX 9070 y GeForce RTX Serie 50 en hasta 12 cuotas.",
    cta: "Ver placas de video",
    category: "Placas de Video",
    query: "",
    image:
      "https://imagenes.compragamer.com/productos/placa-de-video-asrock-radeon-rx-9070-16gb-gddr6-challenger-21819-general-cc5fd381-grn.jpg",
    gradient: "from-[#090d16] via-[#131d33] to-[#1e1b4b]",
  },
  {
    badge: "MOVILIDAD & POTENCIA · 12 CUOTAS",
    title: "NOTEBOOKS GAMER & CREADORES EN OFERTA",
    subtitle: "ASUS ROG, TUF, Lenovo LOQ y Acer Nitro listas para trabajar y jugar.",
    cta: "Explorar notebooks",
    category: "Notebooks",
    query: "",
    image:
      "https://imagenes.compragamer.com/productos/notebook-gamer-asus-tuf-gaming-a16-16-2-5k-qhd-ips-165hz-amd-ryzen-7-260-16gb-21652-general-dc569e39-grn.jpg",
    gradient: "from-[#0b1318] via-[#12222b] to-[#09090b]",
  },
  {
    badge: "CONFORT ERGONÓMICO · HASTA 150 KG",
    title: "RENOVÁ TU SETUP CON SILLAS GAMER PRO",
    subtitle: "Modelos Corsair y Cooler Master en tela respirable con apoyabrazos 4D.",
    cta: "Ver sillas gamer",
    category: "Sillas Gamer",
    query: "",
    image:
      "https://imagenes.compragamer.com/productos/silla-gamer-cooler-master-caliber-x2-ash-gray-4d-peso-max-150kg-21529-general-ef44a299-grn.jpg",
    gradient: "from-[#0d1412] via-[#132620] to-[#09090b]",
  },
  {
    badge: "ESPORTS · HASTA 300HZ",
    title: "MONITORES IPS DE ALTA FRECUENCIA",
    subtitle: "Samsung Odyssey, ViewSonic y ASUS para máxima fluidez competitiva.",
    cta: "Ver monitores",
    category: "Monitores",
    query: "",
    image:
      "https://imagenes.compragamer.com/productos/monitor-gamer-samsung-odyssey-g4-s25hg400el-25-fhd-300hz-ls25hg400elxzb-20312-general-3a407389-grn.jpg",
    gradient: "from-[#120e1a] via-[#1f1633] to-[#09090b]",
  },
];

const QUICK_CATEGORIES = [
  {
    category: "Procesadores",
    label: "Procesadores",
    hint: "Ryzen 7000 / Intel 14ª Gen",
    image:
      "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-7-7800x3d-5-0ghz-turbo-am5-no-incluye-cooler-14664-general-56e3ca6a-grn.jpg",
  },
  {
    category: "Motherboards",
    label: "Motherboards",
    hint: "AM4 · AM5 · LGA1700",
    image:
      "https://imagenes.compragamer.com/productos/mother-asrock-b760m-steel-legend-wifi-lga1700-ddr5-15610-general-fd549e4e-grn.jpg",
  },
  {
    category: "Almacenamiento",
    label: "Almacenamiento",
    hint: "SSD NVMe Gen4 7100MB/s",
    image:
      "https://imagenes.compragamer.com/productos/disco-solido-ssd-m-2-kingston-1tb-nv3-6000mb-s-nvme-pci-e-gen4-x4-16872-general-972c054c-grn.jpg",
  },
  {
    category: "Periféricos",
    label: "Periféricos",
    hint: "Teclados, Mouses & Audio",
    image:
      "https://imagenes.compragamer.com/productos/teclado-mecanico-redragon-kumara-k552-rgb-white-outemu-red-esp-11112-general-0c5a9a7f-grn.jpg",
  },
  {
    category: "Memorias RAM",
    label: "Memorias RAM",
    hint: "DDR4 & DDR5 RGB",
    image:
      "https://imagenes.compragamer.com/productos/memoria-team-ddr5-32gb-2x16gb-6000mhz-t-force-delta-rgb-white-cl30-19408-general-a862f750-grn.jpg",
  },
  {
    category: "Gabinetes y Cooling",
    label: "Gabinetes & Cooling",
    hint: "ATX Mesh & Water Cooling",
    image:
      "https://imagenes.compragamer.com/productos/gabinete-corsair-frame-4000d-argb-3x120mm-argb-rs120-fans-tg-modular-white-atx-17876-general-135fbe37-grn.jpg",
  },
];

interface PartnerBrand {
  name: string;
  logo: ReactNode;
}

const PARTNER_BRANDS: PartnerBrand[] = [
  {
    name: "KEYCHRON",
    logo: (
      <svg
        viewBox="0 0 39.253335 39.253334"
        fill="currentColor"
        aria-hidden="true"
        className="h-5 w-5 shrink-0 sm:h-6 sm:w-6"
      >
        <g transform="translate(-37.795468,-226.7724)">
          <path
            d="m 42.167,91.838 h -1.796 v 13.896 h 1.796 z"
            transform="matrix(1.3333333,0,0,-1.3333333,0,377.95333)"
          />
          <path
            d="m 36.806,105.751 h 9.135 v -1.797 h -9.135 z"
            transform="matrix(1.3333333,0,0,-1.3333333,0,377.95333)"
          />
          <path
            d="m 0,0 -1.272,1.272 6.75,6.731 h 2.544 z"
            transform="matrix(1.3333333,0,0,-1.3333333,55.583333,251.54627)"
          />
          <path
            d="M 0,0 1.362,1.178 7.229,-5.855 4.694,-5.859 Z"
            transform="matrix(1.3333333,0,0,-1.3333333,57.7396,247.72)"
          />
          <path
            d="m 0,0 c -5.897,0 -10.695,4.798 -10.695,10.696 0,5.898 4.798,10.696 10.695,10.696 4.44,0 8.255,-2.721 9.871,-6.582 h 2.008 C 10.169,19.731 5.496,23.279 0,23.279 c -6.938,0 -12.583,-5.645 -12.583,-12.583 0,-6.939 5.645,-12.583 12.583,-12.583 5.52,0 10.211,3.578 11.902,8.533 H 9.894 C 8.294,2.751 4.464,0 0,0"
            transform="matrix(1.3333333,0,0,-1.3333333,57.8756,260.66013)"
          />
        </g>
      </svg>
    ),
  },
  {
    name: "LOGITECH G",
    logo: (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-5 w-5 shrink-0 sm:h-6 sm:w-6"
      >
        <path d="M12.5664 0C10.9101 0 9.352.3143 7.8887.9414c-1.4794.6271-2.766 1.483-3.8594 2.5684-1.0935 1.0854-1.9549 2.359-2.582 3.8222-.6432 1.4473-.9575 3-.9414 4.6563 0 1.6563.3142 3.2164.9414 4.6797.8537 1.9702 2.6764 4.7711 6.4414 6.3672C9.352 23.6784 10.91 24 12.5664 24v-4.9922c-.9809 0-1.8977-.1848-2.75-.5547-1.6852-.7313-2.9903-2.0167-3.7383-3.7402-.7467-1.7207-.736-3.755 0-5.4512.737-1.6981 2.0318-2.9977 3.7383-3.7383.8523-.3698 1.7691-.5546 2.75-.5546Zm.17 9.8418v4.9434h5.8124v5.8144h4.9453V9.8418Z" />
      </svg>
    ),
  },
  {
    name: "ASUS ROG",
    logo: (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-6 w-6 shrink-0 sm:h-7 sm:w-7"
      >
        <path d="M21.3906 5.5833c-1.3467.0115-3.4338.19541-5.9375.97657-1.6024.49851-3.916 2.74203-8.22459 6.90823-.56973.3204-2.67017-.8912-3.88085-1.461 0 0 1.9929 3.1699 2.70507 4.0957 1.06825 1.46 3.02735 2.3145 3.02735 2.3145-.17804-.1781-1.53019-1.6029-1.92188-2.4219-.24926-.3917.03418-.9624 1.95703-2.3867C10.86 12.3268 17.0569 7.09358 23.0391 5.66924c0 0-.601-.09488-1.6485-.08593V5.5833ZM24 7.7708c-2.0653.21366-4.06.81878-5.9473 1.70899C14.2783 11.2602 7.9043 15.8177 7.9043 15.8177c.28486.178.5706.3556.85546.498 3.06234 1.3531 7.58484 2.1716 8.43944 1.8867 2.3858-.7833 5.056-5.8026 5.875-8.1172 0 0-2.4933.9968-5.0215 2.1719-2.1009.9971-4.414 2.1368-4.414 2.1368l5.875-1.7813s-1.5676 3.7036-3.6328 4.1309c-2.0653.4273-5.6973-1.0332-5.6973-1.0332.2849-.2493 4.1302-3.0629 13.1035-6.73051.3917-.28487.6417-.74608.7129-1.20898V7.7708ZM0 11.2942c.35608.9615.8194 1.8525 1.35352 2.7071.64094.819 3.27477 1.4952 3.63086 1.5664C3.34638 14.4282 0 11.2942 0 11.2942Z" />
      </svg>
    ),
  },
  {
    name: "SENNHEISER",
    logo: (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-5 w-5 shrink-0 sm:h-6 sm:w-6"
      >
        <path d="M0 3v18h24V3zm13.209 1.659c-1.428.548-2.799 1.757-3.905 4.182-.321.703-.925 2.062-1.2 2.67-2.224 4.882-3.364 5.932-6.72 5.932V4.35H13.15c.184-.011.235.25.06.309zm9.428 1.894V19.65H10.851c-.181.005-.227-.25-.055-.309 1.427-.548 2.798-1.757 3.904-4.182.321-.703.926-2.062 1.2-2.67 2.22-4.882 3.36-5.932 6.716-5.932z" />
      </svg>
    ),
  },
  {
    name: "SONY PRO",
    logo: (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-6 w-12 shrink-0 sm:h-7 sm:w-14"
      >
        <path d="M8.5505 9.8881c.921 0 1.6574.2303 2.2209.7423.3848.3485.5999.8454.5939 1.3665a1.9081 1.9081 0 0 1-.5939 1.3726c-.5272.4848-1.3483.7423-2.221.7423-.8725 0-1.6785-.2575-2.2148-.7423-.3908-.3485-.609-.8484-.603-1.3726 0-.518.2182-1.015.603-1.3665.5-.4545 1.3847-.7423 2.2149-.7423zm.003 3.6692c.4606 0 .8878-.1606 1.1878-.4575.2999-.2999.4332-.6605.4332-1.1029 0-.4242-.1484-.821-.4333-1.1029-.2938-.2908-.7332-.4545-1.1877-.4545s-.8938.1637-1.1907.4545c-.2848.2818-.4333.6787-.4333 1.103-.006.409.1485.806.4333 1.1029.2969.2939.7332.4575 1.1907.4575zm-4.8418-1.9665c.1605.0424.315.094.4666.1636a1.352 1.352 0 0 1 .3787.2576c.197.206.309.4817.306.7665a.9643.9643 0 0 1-.3787.7788 2.0662 2.0662 0 0 1-.709.3485 3.7231 3.7231 0 0 1-1.1938.1697c-.352 0-.5467-.0406-.8138-.0962l-.077-.016c-.294-.0666-.5817-.1575-.8575-.2787a.0695.0695 0 0 0-.0424-.0121c-.0454 0-.0818.0394-.0818.0848v.203H.1212v-1.4786h.5242a.7559.7559 0 0 0 .1363.418c.2121.2607.4394.3607.6575.4395.3666.1212.7514.1848 1.1362.1969.5526 0 .8756-.134.9455-.163l.009-.0037.0062-.0023c.0616-.0226.3119-.1143.3119-.3916 0-.2743-.2338-.334-.387-.373l-.022-.0058c-.1708-.046-.562-.0872-.9897-.1323l-.1526-.016c-.4848-.0515-.9696-.1273-1.1968-.1758-.4977-.1097-.6942-.2917-.816-.4045l-.0082-.0076A1.0192 1.0192 0 0 1 0 11.1608c0-.497.3394-.797.7575-.9817.4454-.2.9756-.288 1.4392-.288.8211.0031 1.4877.2697 1.727.394.097.0515.1455-.0121.1455-.0606v-.1484h.5272v1.2876h-.4727a.9056.9056 0 0 0-.2939-.4909 1.289 1.289 0 0 0-.297-.1787c-.3968-.1667-.821-.2515-1.2513-.2455-.4423 0-.8665.085-1.0786.2153-.1333.0818-.2.1848-.2.306 0 .1727.1454.2424.2182.2636.1967.0597.6328.103.972.1369.0736.0073.1426.0142.2036.0206.3272.0334 1.012.1243 1.315.2zm18.1673-.9966v-.4787H24v.4696h-.4757c-.1727 0-.2424.0334-.3727.1788l-1.4271 1.63a.098.098 0 0 0-.0182.0698v.7423a1.106 1.106 0 0 0 .0121.103.1496.1496 0 0 0 .1.0909.9368.9368 0 0 0 .1303.009h.4848v.4698h-2.5724v-.4697h.4606a.9343.9343 0 0 0 .1302-.0091.1627.1627 0 0 0 .1031-.091.5626.5626 0 0 0 .009-.1v-.7422c0-.0242 0-.0242-.0333-.0636a606.7592 606.7592 0 0 0-1.4119-1.6028c-.0758-.0788-.2061-.2061-.406-.2061h-.4576v-.4696h2.5876v.4696h-.3121c-.0697 0-.1182.0697-.0576.1455 0 0 .8696 1.0392.8787 1.0513.0091.0122.0152.0122.0273.003.0121-.009.8938-1.0453.8999-1.0543a.0912.0912 0 0 0-.0182-.1273.1095.1095 0 0 0-.0606-.0182zm-6.284-.0031h.4848c.2212 0 .2606.0848.2636.2909l.0273 1.5664-2.5815-2.324H11.944v.4697h.412c.297 0 .3182.1636.3182.309v2.2138c.0004.1285.0009.295-.1818.295h-.506v.4667h2.1634v-.4697h-.5273c-.212 0-.2211-.097-.2242-.303v-1.8816l2.9724 2.6511h.7575l-.0394-2.9966c.003-.218.0182-.2908.2424-.2908h.4726v-.4697H15.595Z" />
      </svg>
    ),
  },
];

export function Home() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 300ms debounce before triggering GET /products?q=...
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchProducts({
      q: debouncedQuery || undefined,
      category: selectedCategory !== "All" ? selectedCategory : undefined,
      min_price: minPrice || undefined,
      max_price: maxPrice || undefined,
      limit: 150,
    })
      .then((data) => {
        if (active) setProducts(data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Error al cargar el catálogo"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, selectedCategory, minPrice, maxPrice]);

  const hasActiveFilters =
    searchInput !== "" || selectedCategory !== "All" || minPrice !== "" || maxPrice !== "";

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedQuery("");
    setSelectedCategory("All");
    setMinPrice("");
    setMaxPrice("");
  };

  const jumpToCategory = (category: string, query = "") => {
    if (category === "All" && !query) {
      resetFilters();
    } else {
      setSelectedCategory(category);
      setSearchInput(query);
      setDebouncedQuery(query);
    }
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="bg-white text-black">
      {/* SHOP.CO Editorial Hero */}
      <section className="overflow-x-clip bg-[#F2F0F1]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-[0.95fr_1.15fr] lg:items-start lg:gap-10">
            <div className="max-w-3xl">
              <h1 className="font-display text-3xl font-extrabold uppercase leading-[1.05] tracking-tight text-black sm:text-5xl lg:text-6xl">
                HARDWARE QUE IMPULSA TU SETUP
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-black/60 sm:text-lg">
                Periféricos e instrumentos de escritorio seleccionados por ingeniería acústica,
                baja latencia y durabilidad estructural.
              </p>
              <div className="mt-8">
                <a
                  href="#catalog"
                  className="inline-flex items-center gap-2 rounded-full bg-black px-8 py-4 text-sm font-semibold text-white transition-colors hover:bg-black/85"
                >
                  Explorar catálogo
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-2 border-t border-black/10 pt-6 sm:mt-12 sm:max-w-xl sm:gap-8 sm:pt-8">
                <div className="border-r border-black/10 pr-2 sm:pr-4">
                  <p className="font-display text-xl font-extrabold text-black sm:text-3xl">
                    38+
                  </p>
                  <p className="mt-1 text-[11px] text-black/60 sm:text-sm">Productos Pro</p>
                </div>
                <div className="border-r border-black/10 pr-2 sm:pr-4">
                  <p className="font-display text-xl font-extrabold text-black sm:text-3xl">
                    24h
                  </p>
                  <p className="mt-1 text-[11px] text-black/60 sm:text-sm">Despacho Express</p>
                </div>
                <div>
                  <p className="font-display text-xl font-extrabold text-black sm:text-3xl">
                    12x
                  </p>
                  <p className="mt-1 text-[11px] text-black/60 sm:text-sm">Cuotas y Garantía</p>
                </div>
              </div>
            </div>

            <div className="relative h-[240px] w-full sm:h-[380px] lg:h-[440px] lg:translate-x-12 lg:-translate-y-14">
              <HalftoneReveal
                src="/images/keyboard-hero.png"
                fit="contain"
                mode="mono"
                shape="dot"
                cellSize={6}
                angle={45}
                inkColor="#120f17"
                paperColor="#F2F0F1"
                revealRadius={160}
                wander
                clickBurst
                intro
              />
            </div>
          </div>
        </div>
      </section>

      {/* Brand Strip */}
      <section className="relative overflow-hidden bg-[#05050a] py-6 text-white">
        <NeoTokyoGrid className="absolute inset-0 opacity-65" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#05050a]/45"
        />
        <div className="animate-marquee-unified relative z-10 flex w-max items-center will-change-transform">
          {[0, 1].map((half) => (
            <div
              key={half}
              aria-hidden={half === 1}
              className="flex shrink-0 items-center gap-14 pr-14 sm:gap-20 sm:pr-20"
            >
              {[0, 1].map((repeat) =>
                PARTNER_BRANDS.map((brand) => (
                  <div
                    key={`${half}-${repeat}-${brand.name}`}
                    className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[#e8f8ff] drop-shadow-[0_0_10px_rgba(0,170,255,0.9)] transition-all hover:text-white hover:drop-shadow-[0_0_14px_rgba(255,105,180,0.95)]"
                  >
                    {brand.logo}
                    <span className="font-display text-base font-extrabold tracking-widest [text-shadow:0_0_8px_rgba(0,170,255,0.95),0_0_18px_rgba(100,200,255,0.7)] sm:text-lg">
                      {brand.name}
                    </span>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Especial Navidad Gamer · Banner Compacto */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-[#04050a] text-white shadow-lg">
          <img
            src="/images/navidad-banner.jpg"
            alt="Especial Navidad Gamer KINETIC"
            className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover object-[85%_60%] sm:w-[68%] lg:w-[56%]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#04050a] via-[#04050a]/90 to-[#04050a]/15 sm:via-[#04050a]/80 sm:to-transparent"
          />

          <div className="relative z-10 flex min-h-[168px] flex-col justify-center px-5 py-5 sm:min-h-[188px] sm:px-8 sm:py-6 lg:h-[205px] lg:min-h-0 lg:max-w-[58%] lg:px-10 lg:py-0">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-200 backdrop-blur-sm">
              <Sparkles className="h-3 w-3 text-amber-300" />
              Especial Navidad · Hasta 30% OFF
            </span>

            <h2 className="mt-2 font-display text-xl font-extrabold uppercase leading-[1.08] tracking-tight text-white sm:text-2xl lg:text-[28px]">
              OFERTAS Y PROMOCIONES DE TEMPORADA
            </h2>

            <p className="mt-1.5 max-w-lg text-xs leading-snug text-white/75 sm:text-sm">
              Precios especiales por transferencia y hasta 12 cuotas sin interés en hardware
              seleccionado.
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  document.getElementById("promo-banners")?.scrollIntoView({ behavior: "smooth" })
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-amber-200"
              >
                Explorar ofertas
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <span className="hidden items-center rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/80 sm:inline-flex">
                Envío 24hs · Garantía oficial
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Explorá por Rubro */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-black sm:text-3xl">
            EXPLORÁ POR RUBRO
          </h2>
          <button
            type="button"
            onClick={() => jumpToCategory("All")}
            className="text-xs font-semibold uppercase tracking-wider text-black/65 underline-offset-4 hover:text-black hover:underline"
          >
            Ver todo el catálogo
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {QUICK_CATEGORIES.map((item) => (
            <button
              key={item.category}
              type="button"
              onClick={() => jumpToCategory(item.category)}
              className="group flex flex-col items-center rounded-[20px] border border-black/10 bg-[#F7F7F7] p-4 text-center transition-all hover:-translate-y-0.5 hover:border-black/30 hover:bg-white hover:shadow-md"
            >
              <div className="h-24 w-24 overflow-hidden rounded-xl bg-white p-2">
                <img
                  src={item.image}
                  alt={item.label}
                  loading="lazy"
                  className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-black">{item.label}</p>
              <p className="mt-0.5 text-[11px] text-black/55">{item.hint}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Carousel de Productos Destacados */}
      {products.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <ProductCarousel
            title="Productos Destacados"
            subtitle="Deslizá horizontalmente o usá las flechas para explorar el catálogo."
            products={products.slice(0, 14)}
          />
        </section>
      )}

      {/* Banners Destacados · Hardware Core (2 Anchos) */}
      <section id="promo-banners" className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {LOWER_PROMO_BANNERS.slice(0, 2).map((banner) => (
            <button
              key={banner.category}
              type="button"
              onClick={() => jumpToCategory(banner.category)}
              className="group relative flex min-h-[190px] w-full overflow-hidden rounded-[20px] border border-black/10 bg-[#07090f] text-left text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 sm:min-h-[210px] lg:h-[225px] lg:min-h-0"
            >
              <img
                src={banner.image}
                alt={banner.title}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-[75%_50%] transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#07090f]/95 via-[#07090f]/65 to-transparent"
              />
              <div className="relative z-10 flex h-full max-w-[66%] flex-col justify-between p-5 sm:max-w-[60%] sm:p-7">
                <div>
                  <span className="inline-flex w-fit rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-cyan-200 backdrop-blur-sm">
                    {banner.badge}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-extrabold uppercase leading-tight tracking-tight text-white sm:text-xl lg:text-2xl">
                    {banner.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-white/75 sm:text-[13px]">
                    {banner.subtitle}
                  </p>
                </div>
                <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors group-hover:bg-white group-hover:text-black">
                  {banner.cta}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Catalog Section */}
      <main id="catalog" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <section className="mb-10 border-b border-black/10 pb-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-black sm:text-4xl">
                CATÁLOGO
              </h2>
              <p className="mt-2 text-sm text-black/60">
                Filtra por categoría, rango de precio o busca tu próximo periférico.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/45" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar Ryzen, RTX, notebook, monitor, teclado..."
                className="w-full rounded-full bg-[#F0F0F0] py-3 pl-11 pr-4 text-sm text-black placeholder-black/45 outline-none transition-colors focus:ring-2 focus:ring-black/20"
              />
            </div>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="hidden h-4 w-4 text-black/45 sm:block" />
              <input
                type="number"
                min="0"
                step="1"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min $"
                className="w-28 rounded-full bg-[#F0F0F0] px-4 py-3 font-mono text-xs text-black placeholder-black/45 outline-none focus:ring-2 focus:ring-black/20"
              />
              <span className="text-black/30">—</span>
              <input
                type="number"
                min="0"
                step="1"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max $"
                className="w-28 rounded-full bg-[#F0F0F0] px-4 py-3 font-mono text-xs text-black placeholder-black/45 outline-none focus:ring-2 focus:ring-black/20"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-black/15 bg-white px-5 py-3 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-black text-white"
                      : "bg-[#F0F0F0] text-black/70 hover:bg-black/10 hover:text-black"
                  }`}
                >
                  {category === "All" ? "Todos" : category}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="mb-8 rounded-[20px] bg-[#FF3333]/10 p-4 text-sm font-medium text-[#FF3333]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="space-y-4">
                <div className="aspect-[4/3] animate-pulse rounded-[20px] bg-[#F0EEED]" />
                <div className="h-5 w-2/3 animate-pulse rounded-full bg-[#F0EEED]" />
                <div className="h-4 w-1/3 animate-pulse rounded-full bg-[#F0EEED]" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-[20px] bg-[#F0EEED] p-12 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-black/50">
              0 RESULTADOS
            </p>
            <p className="mt-2 text-sm text-black/70">
              No encontramos productos que coincidan con tus filtros actuales.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black/85"
              >
                Restablecer filtros
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-12">
            {Array.from({ length: Math.ceil(products.length / 6) }).map((_, chunkIdx) => {
              const chunk = products.slice(chunkIdx * 6, chunkIdx * 6 + 6);
              const hasMoreBelow = (chunkIdx + 1) * 6 < products.length;
              const inlineBanner =
                hasMoreBelow && chunkIdx < CATALOG_INLINE_BANNERS.length
                  ? CATALOG_INLINE_BANNERS[chunkIdx]
                  : null;

              return (
                <div key={chunkIdx} className="space-y-12">
                  <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                    {chunk.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>

                  {inlineBanner && (
                    <button
                      type="button"
                      onClick={() => jumpToCategory(inlineBanner.category, inlineBanner.query)}
                      className={`group relative flex w-full flex-col items-start justify-between gap-6 overflow-hidden rounded-[22px] bg-gradient-to-r ${inlineBanner.gradient} p-6 text-left text-white shadow-lg transition-transform duration-300 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:px-9 sm:py-7`}
                    >
                      <div className="max-w-xl">
                        <span className="inline-block rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-200">
                          {inlineBanner.badge}
                        </span>
                        <h3 className="mt-2.5 font-display text-xl font-extrabold uppercase leading-tight tracking-tight text-white sm:text-2xl">
                          {inlineBanner.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-white/75 sm:text-sm">
                          {inlineBanner.subtitle}
                        </p>
                        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black transition-colors group-hover:bg-amber-200">
                          {inlineBanner.cta}
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>

                      <div className="h-28 w-36 shrink-0 self-end overflow-hidden rounded-2xl bg-white p-2.5 shadow-md sm:h-32 sm:w-44 sm:self-center">
                        <img
                          src={inlineBanner.image}
                          alt={inlineBanner.title}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Banners Inferiores · Setup, Notebooks & Movilidad */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-black/45">
              Secciones destacadas
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase tracking-tight text-black sm:text-3xl">
              COMPLETÁ TU SETUP GAMER
            </h2>
          </div>
          <p className="text-xs text-black/55 sm:text-sm">
            Notebooks de última generación, monitores rápidos y sillas ergonómicas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {LOWER_PROMO_BANNERS.slice(2).map((banner, index) => (
            <button
              key={banner.category}
              type="button"
              onClick={() => jumpToCategory(banner.category)}
              className={`group relative flex min-h-[190px] w-full overflow-hidden rounded-[20px] border border-black/10 bg-[#07090f] text-left text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 sm:min-h-[210px] lg:h-[220px] lg:min-h-0 ${
                index === 2 ? "sm:col-span-2 lg:col-span-1" : ""
              }`}
            >
              <img
                src={banner.image}
                alt={banner.title}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-[78%_50%] transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#07090f]/95 via-[#07090f]/75 to-[#07090f]/10"
              />
              <div className="relative z-10 flex h-full max-w-[68%] flex-col justify-between p-5 sm:p-6">
                <div>
                  <span className="inline-flex w-fit rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-cyan-200 backdrop-blur-sm">
                    {banner.badge}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-extrabold uppercase leading-tight tracking-tight text-white sm:text-xl">
                    {banner.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-white/75 sm:text-[13px]">
                    {banner.subtitle}
                  </p>
                </div>
                <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors group-hover:bg-white group-hover:text-black">
                  {banner.cta}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Ventajas E-Commerce Hardware */}
      <section className="mx-auto mb-24 max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="grid gap-4 rounded-[24px] border border-black/10 bg-[#F7F7F7] p-6 sm:grid-cols-2 lg:grid-cols-4 lg:p-8">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold uppercase text-black">
                Transferencia y Cuotas
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-black/60">
                Precio especial por transferencia/depósito o hasta 12 cuotas con tarjetas bancarias.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold uppercase text-black">
                Envíos a Todo el País
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-black/60">
                Despacho en 24hs vía OCA / Correo Argentino y motomensajería en CABA y GBA.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold uppercase text-black">
                Armado y Testeo Pro
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-black/60">
                Todas las PCs armadas se prueban antes de despachar y viajan con cajas originales.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold uppercase text-black">
                Garantía Oficial
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-black/60">
                30 días de cambio directo post-venta y garantía oficial directa con cada fabricante.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SHOP.CO Style Newsletter & Footer */}
      <footer className="mt-16 bg-[#F0F0F0] pb-12 pt-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="-mt-40 mb-14 flex flex-col justify-between gap-6 rounded-[20px] bg-black px-6 py-9 text-white sm:px-12 lg:flex-row lg:items-center">
            <h2 className="max-w-lg font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl">
              MANTENTE AL DÍA CON LOS NUEVOS LANZAMIENTOS DE HARDWARE
            </h2>
            <div className="flex w-full max-w-sm flex-col gap-3">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/45" />
                <input
                  type="email"
                  placeholder="Ingresa tu correo electrónico"
                  className="w-full rounded-full bg-white py-3 pl-11 pr-4 text-sm text-black placeholder-black/45 outline-none"
                />
              </div>
              <a
                href="#catalog"
                className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition-colors hover:bg-white/90"
              >
                Suscribirme al boletín
              </a>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 border-b border-black/10 pb-10 sm:flex-row sm:items-end">
            <div>
              <span className="font-display text-2xl font-extrabold uppercase tracking-tight text-black">
                KINETIC.
              </span>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-black/60">
                Hardware de precisión, teclados mecánicos, audio Hi-Fi y periféricos diseñados
                para setups exigentes.
              </p>
            </div>
            <p className="text-xs text-black/50">
              KINETIC Hardware Lab © {new Date().getFullYear()}. Todos los derechos reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
