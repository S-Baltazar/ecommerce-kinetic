import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  Cpu,
  Gamepad2,
  HardDrive,
  Layers,
  Monitor,
  Plus,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { extractApiError } from "../api/client";
import { fetchProducts } from "../api/products";
import { PcBenchmarkModal } from "../components/PcBenchmarkModal";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { Product } from "../types";
import { calcListPrice, formatARS } from "../utils/currency";

type SocketType = "AM4" | "AM5" | "LGA1700";
type RamType = "DDR4" | "DDR5";
type FormFactor = "ATX" | "Micro-ATX" | "Mini-ITX";

interface CpuMeta {
  socket: SocketType;
  tdp: number;
  includesCooler: boolean;
  hasIgpu: boolean;
  brand: "AMD" | "Intel";
}

interface MotherboardMeta {
  socket: SocketType;
  ramType: RamType;
  formFactor: FormFactor;
  m2Slots: number;
}

interface RamMeta {
  ramType: RamType;
}

interface GpuMeta {
  tdp: number;
  minPsuWatts: number;
}

interface CoolerMeta {
  sockets: SocketType[];
  radiatorMm: number; // 0 for air cooler, 120/240/360 for AIO
}

interface CaseMeta {
  formFactors: FormFactor[];
  maxRadiatorMm: number;
}

interface PsuMeta {
  watts: number;
}

interface StorageMeta {
  isM2: boolean;
}

function getCpuMeta(p: Product): CpuMeta {
  const n = p.name.toUpperCase();
  const brand: "AMD" | "Intel" = n.includes("INTEL") ? "Intel" : "AMD";
  let socket: SocketType = "AM4";
  if (n.includes("AM5")) socket = "AM5";
  else if (n.includes("LGA1700") || n.includes("1700")) socket = "LGA1700";

  let tdp = 65;
  if (n.includes("7800X3D")) tdp = 120;
  else if (n.includes("14400")) tdp = 148;
  else if (n.includes("12700")) tdp = 180;
  else if (n.includes("14100")) tdp = 110;

  const includesCooler = n.includes("+ COOLER") || n.includes("STEALTH") || n.includes("14100F") || n.includes("14400F") || n.includes("12400F") || n.includes("12700");
  const hasIgpu = !n.includes("4500") && !n.includes("5700X") && !n.includes("14100F") && !n.includes("12400F") && !n.includes("14400F");

  return { socket, tdp, includesCooler, hasIgpu, brand };
}

function getMotherboardMeta(p: Product): MotherboardMeta {
  const n = p.name.toUpperCase();
  let socket: SocketType = "AM4";
  if (n.includes("AM5") || n.includes("B650")) socket = "AM5";
  else if (n.includes("LGA1700") || n.includes("H610") || n.includes("B760")) socket = "LGA1700";

  const ramType: RamType = n.includes("DDR5") || socket === "AM5" ? "DDR5" : "DDR4";
  const formFactor: FormFactor = n.includes("M-") || n.includes("B550M") || n.includes("B650M") || n.includes("H610M") || n.includes("B760M")
    ? "Micro-ATX"
    : "ATX";
  const m2Slots = n.includes("PRO RS") || n.includes("STEEL LEGEND") ? 3 : n.includes("B550") || n.includes("B650M-A") || n.includes("RIPTIDE") ? 2 : 1;

  return { socket, ramType, formFactor, m2Slots };
}

function getRamMeta(p: Product): RamMeta {
  return { ramType: p.name.toUpperCase().includes("DDR5") ? "DDR5" : "DDR4" };
}

function getGpuMeta(p: Product): GpuMeta {
  const n = p.name.toUpperCase();
  if (n.includes("5070")) return { tdp: 250, minPsuWatts: 750 };
  if (n.includes("9070")) return { tdp: 220, minPsuWatts: 650 };
  if (n.includes("5060 TI")) return { tdp: 180, minPsuWatts: 650 };
  if (n.includes("3060")) return { tdp: 170, minPsuWatts: 650 };
  if (n.includes("9060 XT")) return { tdp: 160, minPsuWatts: 550 };
  if (n.includes("7600")) return { tdp: 165, minPsuWatts: 550 };
  if (n.includes("5060")) return { tdp: 145, minPsuWatts: 550 };
  return { tdp: 150, minPsuWatts: 550 };
}

function isCoolerProduct(p: Product): boolean {
  const n = p.name.toUpperCase();
  return p.category === "Gabinetes y Cooling" && (n.includes("COOLER") || n.includes("HYDROSHIFT"));
}

function isCaseProduct(p: Product): boolean {
  return p.category === "Gabinetes y Cooling" && p.name.toUpperCase().includes("GABINETE");
}

function getCoolerMeta(p: Product): CoolerMeta {
  const n = p.name.toUpperCase();
  let radiatorMm = 0;
  if (n.includes("360")) radiatorMm = 360;
  else if (n.includes("240")) radiatorMm = 240;
  else if (n.includes("120")) radiatorMm = 120;
  return { sockets: ["AM4", "AM5", "LGA1700"], radiatorMm };
}

function getCaseMeta(p: Product): CaseMeta {
  const n = p.name.toUpperCase();
  const formFactors: FormFactor[] = n.includes("S100")
    ? ["Micro-ATX", "Mini-ITX"]
    : ["ATX", "Micro-ATX", "Mini-ITX"];
  let maxRadiatorMm = 240;
  if (n.includes("4000D") || n.includes("C6 CURVE")) maxRadiatorMm = 360;
  else if (n.includes("CC550")) maxRadiatorMm = 240;
  return { formFactors, maxRadiatorMm };
}

function getPsuMeta(p: Product): PsuMeta {
  const match = p.name.match(/(\d{3,4})\s*W/i);
  return { watts: match ? Number(match[1]) : 650 };
}

function getStorageMeta(p: Product): StorageMeta {
  const n = p.name.toUpperCase();
  return { isM2: n.includes("M.2") || n.includes("NVME") };
}

const STEPS = [
  { id: 1, key: "cpu", label: "Procesador", short: "CPU" },
  { id: 2, key: "mother", label: "Motherboard", short: "Mother" },
  { id: 3, key: "cooler", label: "Cooler CPU", short: "Cooler" },
  { id: 4, key: "ram", label: "Memoria RAM", short: "RAM" },
  { id: 5, key: "gpu", label: "Placa de Video", short: "GPU" },
  { id: 6, key: "storage", label: "Almacenamiento", short: "Disco" },
  { id: 7, key: "psu", label: "Fuente", short: "Fuente" },
  { id: 8, key: "case", label: "Gabinete", short: "Gabinete" },
  { id: 9, key: "monitor", label: "Monitor (Opcional)", short: "Monitor" },
  { id: 10, key: "peripherals", label: "Periféricos y Sillas (Opcional)", short: "Periféricos" },
  { id: 11, key: "summary", label: "Resumen y Pedido", short: "Resumen" },
] as const;

export function PcBuilder() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState<number>(() => {
    const p = Number(searchParams.get("paso"));
    return p >= 1 && p <= 11 ? p : 1;
  });
  const [platformFilter, setPlatformFilter] = useState<"ALL" | "AMD" | "Intel">("ALL");
  const [onlyCompatible, setOnlyCompatible] = useState(true);

  const [selectedCpu, setSelectedCpu] = useState<Product | null>(null);
  const [selectedMother, setSelectedMother] = useState<Product | null>(null);
  const [selectedCooler, setSelectedCooler] = useState<Product | null>(null);
  const [selectedRam, setSelectedRam] = useState<Product | null>(null);
  const [selectedGpu, setSelectedGpu] = useState<Product | null>(null);
  const [selectedStorage, setSelectedStorage] = useState<Product[]>([]);
  const [selectedPsu, setSelectedPsu] = useState<Product | null>(null);
  const [selectedCase, setSelectedCase] = useState<Product | null>(null);
  const [selectedMonitor, setSelectedMonitor] = useState<Product | null>(null);
  const [selectedPeripherals, setSelectedPeripherals] = useState<Product[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [benchmarkOpen, setBenchmarkOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProducts({ limit: 150 })
      .then((data) => {
        if (!active) return;
        setAllProducts(data);

        // Restore build from URL params if present
        const byId = new Map(data.map((p) => [p.id, p]));
        const cpuId = Number(searchParams.get("cpu"));
        const motherId = Number(searchParams.get("mother"));
        const coolerId = Number(searchParams.get("ccpu"));
        const ramId = Number(searchParams.get("mem"));
        const gpuId = Number(searchParams.get("video"));
        const psuId = Number(searchParams.get("fuente"));
        const caseId = Number(searchParams.get("gabinete"));
        const monitorId = Number(searchParams.get("monitor"));
        const hdRaw = searchParams.get("hd");
        const perifRaw = searchParams.get("perif");

        if (cpuId && byId.has(cpuId)) setSelectedCpu(byId.get(cpuId)!);
        if (motherId && byId.has(motherId)) setSelectedMother(byId.get(motherId)!);
        if (coolerId && byId.has(coolerId)) setSelectedCooler(byId.get(coolerId)!);
        if (ramId && byId.has(ramId)) setSelectedRam(byId.get(ramId)!);
        if (gpuId && byId.has(gpuId)) setSelectedGpu(byId.get(gpuId)!);
        if (psuId && byId.has(psuId)) setSelectedPsu(byId.get(psuId)!);
        if (caseId && byId.has(caseId)) setSelectedCase(byId.get(caseId)!);
        if (monitorId && byId.has(monitorId)) setSelectedMonitor(byId.get(monitorId)!);
        if (hdRaw) {
          const drives = hdRaw
            .split(",")
            .map((s) => byId.get(Number(s)))
            .filter((p): p is Product => Boolean(p));
          if (drives.length > 0) setSelectedStorage(drives);
        }
        if (perifRaw) {
          const perifs = perifRaw
            .split(",")
            .map((s) => byId.get(Number(s)))
            .filter((p): p is Product => Boolean(p));
          if (perifs.length > 0) setSelectedPeripherals(perifs);
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "No se pudieron cargar los componentes"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync URL query params with current build
  useEffect(() => {
    const params = new URLSearchParams();
    params.set("paso", String(step));
    if (selectedCpu) params.set("cpu", String(selectedCpu.id));
    if (selectedMother) params.set("mother", String(selectedMother.id));
    if (selectedCooler) params.set("ccpu", String(selectedCooler.id));
    if (selectedRam) params.set("mem", String(selectedRam.id));
    if (selectedGpu) params.set("video", String(selectedGpu.id));
    if (selectedStorage.length > 0) {
      params.set("hd", selectedStorage.map((d) => d.id).join(","));
    }
    if (selectedPsu) params.set("fuente", String(selectedPsu.id));
    if (selectedCase) params.set("gabinete", String(selectedCase.id));
    if (selectedMonitor) params.set("monitor", String(selectedMonitor.id));
    if (selectedPeripherals.length > 0) {
      params.set("perif", selectedPeripherals.map((p) => p.id).join(","));
    }
    setSearchParams(params, { replace: true });
  }, [
    step,
    selectedCpu,
    selectedMother,
    selectedCooler,
    selectedRam,
    selectedGpu,
    selectedStorage,
    selectedPsu,
    selectedCase,
    selectedMonitor,
    selectedPeripherals,
    setSearchParams,
  ]);

  const cpuMeta = selectedCpu ? getCpuMeta(selectedCpu) : null;
  const motherMeta = selectedMother ? getMotherboardMeta(selectedMother) : null;
  const coolerMeta = selectedCooler ? getCoolerMeta(selectedCooler) : null;
  const gpuMeta = selectedGpu ? getGpuMeta(selectedGpu) : null;

  const estimatedWatts = useMemo(() => {
    const c = cpuMeta?.tdp ?? 65;
    const g = gpuMeta?.tdp ?? 0;
    return c + g + 75;
  }, [cpuMeta, gpuMeta]);

  const minRecommendedPsu = useMemo(() => {
    return Math.max(gpuMeta?.minPsuWatts ?? 550, estimatedWatts + 150);
  }, [gpuMeta, estimatedWatts]);

  // Compatibility evaluators
  const checkCompatibility = (product: Product, targetStep: number): string | null => {
    if (targetStep === 2 && cpuMeta) {
      const m = getMotherboardMeta(product);
      if (m.socket !== cpuMeta.socket) {
        return `No compatible · Requiere socket ${cpuMeta.socket} (es ${m.socket})`;
      }
    }
    if (targetStep === 3 && cpuMeta) {
      const c = getCoolerMeta(product);
      if (!c.sockets.includes(cpuMeta.socket)) {
        return `No compatible con socket ${cpuMeta.socket}`;
      }
      if (selectedCase) {
        const cas = getCaseMeta(selectedCase);
        if (c.radiatorMm > cas.maxRadiatorMm) {
          return `Radiador ${c.radiatorMm}mm no entra en ${selectedCase.name}`;
        }
      }
    }
    if (targetStep === 4 && motherMeta) {
      const r = getRamMeta(product);
      if (r.ramType !== motherMeta.ramType) {
        return `No compatible · La motherboard usa ${motherMeta.ramType} (es ${r.ramType})`;
      }
    }
    if (targetStep === 6 && motherMeta) {
      const s = getStorageMeta(product);
      const currentM2Count = selectedStorage.filter((d) => getStorageMeta(d).isM2).length;
      if (s.isM2 && currentM2Count >= motherMeta.m2Slots) {
        return `Límite de ${motherMeta.m2Slots} slot(s) M.2 alcanzado en tu motherboard`;
      }
    }
    if (targetStep === 7) {
      const p = getPsuMeta(product);
      if (p.watts < minRecommendedPsu) {
        return `Potencia insuficiente · Mínimo recomendado ${minRecommendedPsu}W`;
      }
    }
    if (targetStep === 8) {
      const cas = getCaseMeta(product);
      if (motherMeta && !cas.formFactors.includes(motherMeta.formFactor)) {
        return `No compatible · Motherboard ${motherMeta.formFactor} no entra`;
      }
      if (coolerMeta && coolerMeta.radiatorMm > cas.maxRadiatorMm) {
        return `No compatible · Cooler de ${coolerMeta.radiatorMm}mm requiere soporte ${coolerMeta.radiatorMm}mm (soporta hasta ${cas.maxRadiatorMm}mm)`;
      }
    }
    return null;
  };

  // Filtered product lists per step
  const stepProducts = useMemo(() => {
    switch (step) {
      case 1:
        return allProducts.filter((p) => {
          if (p.category !== "Procesadores") return false;
          if (platformFilter === "ALL") return true;
          return getCpuMeta(p).brand === platformFilter;
        });
      case 2:
        return allProducts.filter((p) => p.category === "Motherboards");
      case 3:
        return allProducts.filter(isCoolerProduct);
      case 4:
        return allProducts.filter((p) => p.category === "Memorias RAM");
      case 5:
        return allProducts.filter((p) => p.category === "Placas de Video");
      case 6:
        return allProducts.filter((p) => p.category === "Almacenamiento");
      case 7:
        return allProducts.filter((p) => p.category === "Fuentes");
      case 8:
        return allProducts.filter(isCaseProduct);
      case 9:
        return allProducts.filter((p) => p.category === "Monitores");
      case 10:
        return allProducts.filter(
          (p) => p.category === "Periféricos" || p.category === "Sillas Gamer"
        );
      default:
        return [];
    }
  }, [allProducts, step, platformFilter]);

  const visibleStepProducts = useMemo(() => {
    if (!onlyCompatible) return stepProducts;
    return stepProducts.filter((p) => checkCompatibility(p, step) === null);
  }, [stepProducts, onlyCompatible, step, cpuMeta, motherMeta, coolerMeta, minRecommendedPsu, selectedCase, selectedStorage]);

  // Handlers that cascade compatibility cleanup
  const handleSelectCpu = (cpu: Product) => {
    const newMeta = getCpuMeta(cpu);
    setSelectedCpu(cpu);
    if (selectedMother && getMotherboardMeta(selectedMother).socket !== newMeta.socket) {
      setSelectedMother(null);
      setSelectedRam(null);
    }
    setStep(2);
  };

  const handleSelectMother = (mother: Product) => {
    const newMeta = getMotherboardMeta(mother);
    setSelectedMother(mother);
    if (selectedRam && getRamMeta(selectedRam).ramType !== newMeta.ramType) {
      setSelectedRam(null);
    }
    if (selectedCase && !getCaseMeta(selectedCase).formFactors.includes(newMeta.formFactor)) {
      setSelectedCase(null);
    }
    setStep(3);
  };

  const handleSelectCooler = (cooler: Product) => {
    const newMeta = getCoolerMeta(cooler);
    setSelectedCooler(cooler);
    if (selectedCase && newMeta.radiatorMm > getCaseMeta(selectedCase).maxRadiatorMm) {
      setSelectedCase(null);
    }
    setStep(4);
  };

  const handleSelectRam = (ram: Product) => {
    setSelectedRam(ram);
    setStep(5);
  };

  const handleSelectGpu = (gpu: Product) => {
    setSelectedGpu(gpu);
    const nextMinPsu = Math.max(
      getGpuMeta(gpu).minPsuWatts,
      (cpuMeta?.tdp ?? 65) + getGpuMeta(gpu).tdp + 75 + 150
    );
    if (selectedPsu && getPsuMeta(selectedPsu).watts < nextMinPsu) {
      setSelectedPsu(null);
    }
    setStep(6);
  };

  const handleAddStorage = (drive: Product) => {
    setSelectedStorage((prev) => [...prev, drive]);
  };

  const handleRemoveStorage = (idx: number) => {
    setSelectedStorage((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSelectPsu = (psu: Product) => {
    setSelectedPsu(psu);
    setStep(8);
  };

  const handleSelectCase = (pcCase: Product) => {
    setSelectedCase(pcCase);
    setStep(9);
  };

  const handleSelectMonitor = (monitor: Product) => {
    setSelectedMonitor(monitor);
    setStep(10);
  };

  const handleAddPeripheral = (item: Product) => {
    setSelectedPeripherals((prev) => [...prev, item]);
  };

  const handleRemovePeripheral = (idx: number) => {
    setSelectedPeripherals((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleClearSingleSlot = (targetStep: number) => {
    if (targetStep === 1) setSelectedCpu(null);
    else if (targetStep === 2) setSelectedMother(null);
    else if (targetStep === 3) setSelectedCooler(null);
    else if (targetStep === 4) setSelectedRam(null);
    else if (targetStep === 5) setSelectedGpu(null);
    else if (targetStep === 7) setSelectedPsu(null);
    else if (targetStep === 8) setSelectedCase(null);
    else if (targetStep === 9) setSelectedMonitor(null);
  };

  const handleRemoveStorageById = (productId: number) => {
    setSelectedStorage((prev) => {
      const idx = prev.findIndex((p) => p.id === productId);
      if (idx === -1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleRemovePeripheralById = (productId: number) => {
    setSelectedPeripherals((prev) => {
      const idx = prev.findIndex((p) => p.id === productId);
      if (idx === -1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleReset = () => {
    setSelectedCpu(null);
    setSelectedMother(null);
    setSelectedCooler(null);
    setSelectedRam(null);
    setSelectedGpu(null);
    setSelectedStorage([]);
    setSelectedPsu(null);
    setSelectedCase(null);
    setSelectedMonitor(null);
    setSelectedPeripherals([]);
    setActionError(null);
    setStep(1);
  };

  const selectedItems = useMemo(() => {
    const list: { label: string; product: Product; onRemove: () => void }[] = [];
    if (selectedCpu)
      list.push({ label: "Procesador", product: selectedCpu, onRemove: () => setSelectedCpu(null) });
    if (selectedMother)
      list.push({ label: "Motherboard", product: selectedMother, onRemove: () => setSelectedMother(null) });
    if (selectedCooler)
      list.push({ label: "Cooler CPU", product: selectedCooler, onRemove: () => setSelectedCooler(null) });
    if (selectedRam)
      list.push({ label: "Memoria RAM", product: selectedRam, onRemove: () => setSelectedRam(null) });
    if (selectedGpu)
      list.push({ label: "Placa de Video", product: selectedGpu, onRemove: () => setSelectedGpu(null) });
    selectedStorage.forEach((d, idx) =>
      list.push({
        label: `Almacenamiento #${idx + 1}`,
        product: d,
        onRemove: () => handleRemoveStorage(idx),
      })
    );
    if (selectedPsu)
      list.push({ label: "Fuente de Poder", product: selectedPsu, onRemove: () => setSelectedPsu(null) });
    if (selectedCase)
      list.push({ label: "Gabinete", product: selectedCase, onRemove: () => setSelectedCase(null) });
    if (selectedMonitor)
      list.push({ label: "Monitor", product: selectedMonitor, onRemove: () => setSelectedMonitor(null) });
    selectedPeripherals.forEach((p, idx) =>
      list.push({
        label: `Periférico #${idx + 1}`,
        product: p,
        onRemove: () => handleRemovePeripheral(idx),
      })
    );
    return list;
  }, [
    selectedCpu,
    selectedMother,
    selectedCooler,
    selectedRam,
    selectedGpu,
    selectedStorage,
    selectedPsu,
    selectedCase,
    selectedMonitor,
    selectedPeripherals,
  ]);

  const subtotal = useMemo(
    () => selectedItems.reduce((sum, item) => sum + Number(item.product.price), 0),
    [selectedItems]
  );

  // Build validation warnings
  const missingRequirements = useMemo(() => {
    const missing: string[] = [];
    if (!selectedCpu) missing.push("Falta seleccionar un Procesador");
    if (!selectedMother) missing.push("Falta seleccionar una Motherboard");
    if (cpuMeta && !cpuMeta.includesCooler && !selectedCooler) {
      missing.push(`${selectedCpu?.name} no incluye cooler de fábrica (seleccioná un Cooler CPU)`);
    }
    if (!selectedRam) missing.push("Falta seleccionar Memoria RAM");
    if (cpuMeta && !cpuMeta.hasIgpu && !selectedGpu) {
      missing.push(`${selectedCpu?.name} no tiene gráficos integrados (seleccioná una Placa de Video)`);
    }
    if (selectedStorage.length === 0) missing.push("Falta seleccionar al menos un Almacenamiento");
    if (!selectedPsu) missing.push("Falta seleccionar una Fuente de Poder");
    if (!selectedCase) missing.push("Falta seleccionar un Gabinete");
    return missing;
  }, [
    selectedCpu,
    selectedMother,
    cpuMeta,
    selectedCooler,
    selectedRam,
    selectedGpu,
    selectedStorage,
    selectedPsu,
    selectedCase,
  ]);

  const isBuildComplete = missingRequirements.length === 0;

  const pushBuildToCart = async () => {
    const counts = new Map<number, number>();
    for (const item of selectedItems) {
      counts.set(item.product.id, (counts.get(item.product.id) ?? 0) + 1);
    }
    for (const [productId, qty] of counts.entries()) {
      await addItem(productId, qty);
    }
  };

  const redirectToLoginPreservingBuild = () => {
    const returnUrl = `${location.pathname}${location.search}`;
    sessionStorage.setItem("kinetic_auth_return", returnUrl);
    navigate("/login", { state: { from: returnUrl } });
  };

  const handleAddBuildToCart = async () => {
    if (!user) {
      redirectToLoginPreservingBuild();
      return;
    }
    setActionError(null);
    setSubmitting(true);
    try {
      await pushBuildToCart();
      navigate("/cart");
    } catch (err) {
      setActionError(extractApiError(err, "No se pudo agregar el armado al carrito"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleApplyBenchmarkUpgrade = (
    slot: "cpu" | "gpu" | "ram" | "storage",
    productId: number,
  ) => {
    const prod = allProducts.find((p) => p.id === productId);
    if (!prod) return;
    if (slot === "cpu") setSelectedCpu(prod);
    else if (slot === "gpu") setSelectedGpu(prod);
    else if (slot === "ram") setSelectedRam(prod);
    else if (slot === "storage") setSelectedStorage((prev) => [...prev, prod]);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F7] text-black">
      {/* Header del Armador */}
      <section className="border-b border-black/10 bg-[#07090f] text-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-200">
                <Cpu className="h-3.5 w-3.5" />
                Configurador Inteligente KINETIC
              </span>
              <h1 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-tight sm:text-4xl">
                ARMÁ TU PC A MEDIDA
              </h1>
              <p className="mt-1 text-xs text-white/70 sm:text-sm">
                Validación de compatibilidad en tiempo real por socket, DDR4/DDR5, Watts, slots M.2 y tamaño de radiador.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <Share2 className="h-3.5 w-3.5" />
                {copiedLink ? "Link copiado" : "Compartir armado"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white/80 transition-colors hover:border-red-400/50 hover:bg-red-500/15 hover:text-red-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            </div>
          </div>

          {/* Stepper */}
          <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
            {STEPS.map((s) => {
              const active = step === s.id;
              const completed =
                (s.id === 1 && Boolean(selectedCpu)) ||
                (s.id === 2 && Boolean(selectedMother)) ||
                (s.id === 3 && Boolean(selectedCooler)) ||
                (s.id === 4 && Boolean(selectedRam)) ||
                (s.id === 5 && Boolean(selectedGpu)) ||
                (s.id === 6 && selectedStorage.length > 0) ||
                (s.id === 7 && Boolean(selectedPsu)) ||
                (s.id === 8 && Boolean(selectedCase)) ||
                (s.id === 9 && Boolean(selectedMonitor)) ||
                (s.id === 10 && selectedPeripherals.length > 0);

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? "bg-white text-black shadow"
                      : completed
                        ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        : "border border-white/15 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="font-mono text-[11px]">{s.id}.</span>
                  <span>{s.short}</span>
                  {completed && !active && <Check className="h-3 w-3 text-emerald-300" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-3 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
          {/* Columna izquierda: selector de paso */}
          <section className="min-w-0 rounded-[20px] border border-black/10 bg-white p-4 sm:rounded-[24px] sm:p-6">
            {step < 11 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-black/45">
                      Paso {step} de 10
                    </p>
                    <h2 className="font-display text-2xl font-extrabold uppercase text-black">
                      {STEPS[step - 1].label}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {step === 1 && (
                      <div className="flex rounded-full bg-[#F0F0F0] p-1">
                        {(["ALL", "AMD", "Intel"] as const).map((brand) => (
                          <button
                            key={brand}
                            type="button"
                            onClick={() => setPlatformFilter(brand)}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                              platformFilter === brand
                                ? "bg-black text-white"
                                : "text-black/65 hover:text-black"
                            }`}
                          >
                            {brand === "ALL" ? "Todas" : brand}
                          </button>
                        ))}
                      </div>
                    )}

                    {step > 1 && step <= 8 && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-full border border-black/10 bg-[#F7F7F7] px-3 py-1.5 text-xs font-medium text-black/75">
                        <input
                          type="checkbox"
                          checked={onlyCompatible}
                          onChange={(e) => setOnlyCompatible(e.target.checked)}
                          className="accent-black"
                        />
                        Solo compatibles
                      </label>
                    )}

                    {((step === 3 && cpuMeta?.includesCooler) ||
                      (step === 5 && (!cpuMeta || cpuMeta.hasIgpu)) ||
                      step === 9 ||
                      step === 10) && (
                      <button
                        type="button"
                        onClick={() => setStep(step + 1)}
                        className="rounded-full border border-black/15 px-4 py-1.5 text-xs font-semibold text-black/70 hover:border-black hover:text-black"
                      >
                        {step === 10 ? "Ir al Resumen →" : "Omitir paso →"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Aviso contextual de compatibilidad */}
                {step === 2 && cpuMeta && (
                  <p className="mt-3 rounded-xl bg-[#F0F0F0] px-4 py-2.5 text-xs text-black/75">
                    Filtrando motherboards compatibles con socket{" "}
                    <strong className="text-black">{cpuMeta.socket}</strong> ({selectedCpu?.name}).
                  </p>
                )}
                {step === 3 && cpuMeta && (
                  <p className="mt-3 rounded-xl bg-[#F0F0F0] px-4 py-2.5 text-xs text-black/75">
                    {cpuMeta.includesCooler
                      ? "Tu procesador ya incluye cooler de fábrica. Podés sumar un cooler mejorado o hacer clic en «Omitir paso»."
                      : "Importante: este procesador NO incluye cooler de fábrica. Seleccioná uno compatible."}
                  </p>
                )}
                {step === 4 && motherMeta && (
                  <p className="mt-3 rounded-xl bg-[#F0F0F0] px-4 py-2.5 text-xs text-black/75">
                    Tu motherboard soporta memorias{" "}
                    <strong className="text-black">{motherMeta.ramType}</strong>.
                  </p>
                )}
                {step === 5 && cpuMeta && !cpuMeta.hasIgpu && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                    Tu procesador ({selectedCpu?.name}) no posee gráficos integrados: necesitás elegir una placa de video.
                  </p>
                )}
                {step === 6 && motherMeta && (
                  <p className="mt-3 rounded-xl bg-[#F0F0F0] px-4 py-2.5 text-xs text-black/75">
                    Podés sumar uno o más discos (tu motherboard posee{" "}
                    <strong className="text-black">{motherMeta.m2Slots}</strong> slot(s) M.2). Luego avanzá a Fuentes.
                  </p>
                )}
                {step === 7 && (
                  <p className="mt-3 rounded-xl bg-[#F0F0F0] px-4 py-2.5 text-xs text-black/75">
                    Consumo estimado del sistema: <strong className="text-black">{estimatedWatts}W</strong> · Fuente mínima recomendada:{" "}
                    <strong className="text-black">{minRecommendedPsu}W</strong>.
                  </p>
                )}

                {loading ? (
                  <p className="py-12 text-center text-xs uppercase tracking-widest text-black/45">
                    Cargando componentes...
                  </p>
                ) : error ? (
                  <p className="py-8 text-sm text-red-600">{error}</p>
                ) : visibleStepProducts.length === 0 ? (
                  <div className="mt-6 rounded-2xl bg-[#F7F7F7] p-8 text-center">
                    <p className="text-sm text-black/70">
                      No hay componentes compatibles con la selección actual en este paso.
                    </p>
                    <button
                      type="button"
                      onClick={() => setOnlyCompatible(false)}
                      className="mt-3 rounded-full bg-black px-5 py-2 text-xs font-semibold text-white"
                    >
                      Ver todos igualmente
                    </button>
                  </div>
                ) : (
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {visibleStepProducts.map((product) => {
                      const incompatibility = checkCompatibility(product, step);
                      const isSelected =
                        selectedCpu?.id === product.id ||
                        selectedMother?.id === product.id ||
                        selectedCooler?.id === product.id ||
                        selectedRam?.id === product.id ||
                        selectedGpu?.id === product.id ||
                        selectedPsu?.id === product.id ||
                        selectedCase?.id === product.id ||
                        selectedMonitor?.id === product.id ||
                        selectedStorage.some((d) => d.id === product.id) ||
                        selectedPeripherals.some((p) => p.id === product.id);

                      return (
                        <div
                          key={product.id}
                          className={`flex min-w-0 flex-col justify-between rounded-2xl border p-3 transition-all sm:p-4 ${
                            incompatibility
                              ? "border-red-200 bg-red-50/40 opacity-65"
                              : isSelected
                                ? "border-black bg-[#F7F7F7] ring-1 ring-black"
                                : "border-black/10 bg-white hover:border-black/30"
                          }`}
                        >
                          <div className="flex gap-3 sm:gap-4">
                            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-white p-1.5 sm:h-20 sm:w-20">
                              <img
                                src={product.image_url}
                                alt={product.name}
                                loading="lazy"
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="font-display text-sm font-bold leading-snug text-black">
                                {product.name}
                              </h3>
                              <p className="mt-1 line-clamp-2 text-xs text-black/60">
                                {product.description}
                              </p>
                              <p className="mt-2 font-mono text-base font-bold text-black">
                                {formatARS(product.price)}
                              </p>
                            </div>
                          </div>

                          {incompatibility ? (
                            <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-700">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {incompatibility}
                            </p>
                          ) : (
                            <div className="mt-4 flex items-center justify-end gap-2">
                              {isSelected && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (step === 6) handleRemoveStorageById(product.id);
                                    else if (step === 10) handleRemovePeripheralById(product.id);
                                    else handleClearSingleSlot(step);
                                  }}
                                  aria-label="Quitar componente elegido"
                                  title="Quitar selección"
                                  className="inline-flex items-center justify-center rounded-full border border-red-200 bg-red-50 p-2 text-red-600 transition-colors hover:border-red-400 hover:bg-red-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (step === 1) handleSelectCpu(product);
                                  else if (step === 2) handleSelectMother(product);
                                  else if (step === 3) handleSelectCooler(product);
                                  else if (step === 4) handleSelectRam(product);
                                  else if (step === 5) handleSelectGpu(product);
                                  else if (step === 6) handleAddStorage(product);
                                  else if (step === 7) handleSelectPsu(product);
                                  else if (step === 8) handleSelectCase(product);
                                  else if (step === 9) handleSelectMonitor(product);
                                  else if (step === 10) handleAddPeripheral(product);
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                                  isSelected
                                    ? "bg-emerald-700 text-white"
                                    : "bg-black text-white hover:bg-black/85"
                                }`}
                              >
                                {step === 6 || step === 10 ? (
                                  <>
                                    <Plus className="h-3.5 w-3.5" />
                                    {step === 6 ? "Agregar disco" : "Agregar al armado"}
                                  </>
                                ) : isSelected ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    Seleccionado
                                  </>
                                ) : (
                                  "Seleccionar"
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {step === 6 && selectedStorage.length > 0 && (
                  <div className="mt-6 flex justify-end border-t border-black/10 pt-4">
                    <button
                      type="button"
                      onClick={() => setStep(7)}
                      className="rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-black/85"
                    >
                      Continuar a Fuentes →
                    </button>
                  </div>
                )}

                {step === 10 && (
                  <div className="mt-6 flex justify-end border-t border-black/10 pt-4">
                    <button
                      type="button"
                      onClick={() => setStep(11)}
                      className="rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-black/85"
                    >
                      Ver Resumen y Crear Pedido →
                    </button>
                  </div>
                )}
              </>
            ) : (
              /* Paso 9: Resumen del Armado */
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-black/45">
                      Paso final
                    </p>
                    <h2 className="font-display text-2xl font-extrabold uppercase text-black">
                      RESUMEN DE TU PC ARMADA
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
                      isBuildComplete
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {isBuildComplete ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        100% Compatible y Completo
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        Faltan componentes
                      </>
                    )}
                  </span>
                </div>

                {missingRequirements.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                    <p className="font-bold">Para completar tu armado revisá:</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5">
                      {missingRequirements.map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedItems.length === 0 ? (
                  <div className="mt-8 rounded-2xl bg-[#F7F7F7] p-10 text-center">
                    <p className="text-sm text-black/65">Todavía no seleccionaste ningún componente.</p>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="mt-4 rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white"
                    >
                      Empezar por el Procesador
                    </button>
                  </div>
                ) : (
                  <div className="mt-6 divide-y divide-black/10 rounded-2xl border border-black/10">
                    {selectedItems.map((item, idx) => (
                      <div key={`${item.label}-${item.product.id}-${idx}`} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-white p-1 sm:h-14 sm:w-14">
                            <img
                              src={item.product.image_url}
                              alt={item.product.name}
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                              {item.label}
                            </p>
                            <p className="font-display text-sm font-bold text-black">
                              {item.product.name}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          <span className="font-mono text-sm font-bold text-black">
                            {formatARS(item.product.price)}
                          </span>
                          <button
                            type="button"
                            onClick={item.onRemove}
                            aria-label={`Quitar ${item.product.name}`}
                            title="Quitar del armado"
                            className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-600 transition-colors hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F7F7F7] px-4 py-3 text-xs text-black/75 sm:px-5 sm:py-4">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <Sparkles className="h-4 w-4 text-black" />
                    Armado profesional y testeo térmico en laboratorio KINETIC
                  </span>
                  <span className="font-bold text-emerald-700">BONIFICADO ($0)</span>
                </div>

                {selectedItems.length > 0 && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-500/30 bg-[#07090f] px-5 py-4 text-white">
                    <div>
                      <p className="font-display text-sm font-extrabold uppercase tracking-wide">
                        ¿Querés saber qué juegos corre tu nueva PC?
                      </p>
                      <p className="mt-0.5 text-xs text-white/70">
                        Compará tu armado contra requisitos reales de Steam y reviews de juegos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBenchmarkOpen(true)}
                      className="inline-flex items-center gap-2 rounded-full bg-cyan-400 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-black transition-colors hover:bg-cyan-300"
                    >
                      <Gamepad2 className="h-4 w-4" />
                      Probá tu PC
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Columna derecha: Subtotal & Armado en vivo */}
          <aside className="h-fit min-w-0 rounded-[20px] border border-black/10 bg-white p-4 sm:rounded-[24px] sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <h2 className="font-display text-lg font-extrabold uppercase text-black">
                Tu Configuración
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F0F0] px-2.5 py-1 font-mono text-[11px] font-semibold text-black">
                <Zap className="h-3 w-3 text-amber-500" />
                ~{estimatedWatts}W
              </span>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              {[
                { label: "CPU", stepId: 1, item: selectedCpu, icon: Cpu },
                { label: "Motherboard", stepId: 2, item: selectedMother, icon: Layers },
                { label: "Cooler", stepId: 3, item: selectedCooler, icon: Sparkles },
                { label: "RAM", stepId: 4, item: selectedRam, icon: Layers },
                { label: "Placa de Video", stepId: 5, item: selectedGpu, icon: Monitor },
                { label: "Fuente", stepId: 7, item: selectedPsu, icon: Zap },
                { label: "Gabinete", stepId: 8, item: selectedCase, icon: ShieldCheck },
                { label: "Monitor (opc.)", stepId: 9, item: selectedMonitor, icon: Monitor },
              ].map((slot) => (
                <button
                  key={slot.label}
                  type="button"
                  onClick={() => setStep(slot.stepId)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-black/5 bg-[#F9F9F9] px-3 py-2 text-left transition-colors hover:border-black/25"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                      {slot.label}
                    </p>
                    <p className="truncate font-medium text-black">
                      {slot.item ? slot.item.name : "Sin seleccionar"}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-black">
                    {slot.item ? formatARS(slot.item.price) : "—"}
                  </span>
                </button>
              ))}

              {/* Discos */}
              <div className="rounded-xl border border-black/5 bg-[#F9F9F9] px-3 py-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(6)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-black/45 hover:text-black"
                  >
                    <HardDrive className="h-3 w-3" />
                    Almacenamiento ({selectedStorage.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(6)}
                    className="text-[11px] font-semibold text-black underline"
                  >
                    + Agregar
                  </button>
                </div>
                {selectedStorage.length === 0 ? (
                  <p className="mt-1 text-xs text-black/55">Sin seleccionar</p>
                ) : (
                  <div className="mt-1.5 space-y-1">
                    {selectedStorage.map((drive, idx) => (
                      <div key={`${drive.id}-${idx}`} className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-black">
                          {drive.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-black">
                            {formatARS(drive.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveStorage(idx)}
                            aria-label="Quitar disco"
                            className="text-black/40 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Periféricos */}
              <div className="rounded-xl border border-black/5 bg-[#F9F9F9] px-3 py-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(10)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-black/45 hover:text-black"
                  >
                    Periféricos y Sillas ({selectedPeripherals.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(10)}
                    className="text-[11px] font-semibold text-black underline"
                  >
                    + Agregar
                  </button>
                </div>
                {selectedPeripherals.length === 0 ? (
                  <p className="mt-1 text-xs text-black/55">Opcional</p>
                ) : (
                  <div className="mt-1.5 space-y-1">
                    {selectedPeripherals.map((perif, idx) => (
                      <div key={`${perif.id}-${idx}`} className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-black">
                          {perif.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-black">
                            {formatARS(perif.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePeripheral(idx)}
                            aria-label="Quitar periférico"
                            className="text-black/40 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Subtotal */}
            <div className="mt-5 border-t border-black/10 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Subtotal Transferencia
                </span>
                <span className="font-mono text-2xl font-extrabold text-black">
                  {formatARS(subtotal)}
                </span>
              </div>
              <p className="mt-1 text-right text-xs text-black/50">
                Precio de lista (12 cuotas): {formatARS(calcListPrice(subtotal))}
              </p>
            </div>

            {actionError && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {actionError}
              </p>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => setBenchmarkOpen(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-cyan-500/40 bg-[#07090f] px-5 py-3 text-xs font-bold text-cyan-300 transition-colors hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Gamepad2 className="h-4 w-4" />
                Probá tu PC
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0 || submitting}
                onClick={handleAddBuildToCart}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-black px-5 py-3 text-xs font-semibold text-white transition-colors hover:bg-black/85 disabled:cursor-not-allowed disabled:bg-black/20"
              >
                <ShoppingBag className="h-4 w-4" />
                {submitting ? "Agregando al carrito..." : "Agregar todo al carrito"}
              </button>
            </div>
          </aside>
        </div>
      </main>

      {/* Barra fija inferior en mobile para ver el total y pagar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/15 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              Total ({selectedItems.length} comp.)
            </p>
            <p className="truncate font-mono text-lg font-extrabold text-black">
              {formatARS(subtotal)}
            </p>
          </div>
          <button
            type="button"
            disabled={selectedItems.length === 0 || submitting}
            onClick={handleAddBuildToCart}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-black/85 disabled:cursor-not-allowed disabled:bg-black/20"
          >
            <ShoppingBag className="h-4 w-4" />
            {submitting ? "Agregando..." : "Pagar / Carrito"}
          </button>
        </div>
      </div>

      <PcBenchmarkModal
        open={benchmarkOpen}
        onClose={() => setBenchmarkOpen(false)}
        build={{
          cpu_id: selectedCpu?.id ?? null,
          motherboard_id: selectedMother?.id ?? null,
          ram_id: selectedRam?.id ?? null,
          gpu_id: selectedGpu?.id ?? null,
          storage_ids: selectedStorage.map((d) => d.id),
          psu_id: selectedPsu?.id ?? null,
          cpu_name: selectedCpu?.name ?? null,
          motherboard_name: selectedMother?.name ?? null,
          ram_name: selectedRam?.name ?? null,
          gpu_name: selectedGpu?.name ?? null,
          storage_names: selectedStorage.map((d) => d.name),
          psu_name: selectedPsu?.name ?? null,
        }}
        onApplyUpgrade={handleApplyBenchmarkUpgrade}
      />
    </div>
  );
}
