from decimal import Decimal

from app.database import SessionLocal
from app.models.cart import CartItem
from app.models.order import OrderItem
from app.models.product import Product
from app.models.user import User, UserRole
from app.security import hash_password

SEED_PRODUCTS = [
    # --- PCs Armadas ---
    {
        "name": "PC Gamer Entry AMD Ryzen 5 5600GT + 16GB + 1TB SSD",
        "description": (
            "PC Gamer armada y testeada de entrada con excelente rendimiento en esports (Valorant, CS2, LoL, Fortnite) "
            "sin necesidad de placa dedicada inicial. Equipada con AMD Ryzen 5 5600GT (6 núcleos / 12 hilos) con gráficos "
            "Radeon Vega integrados, 16GB RAM DDR4 3200MHz, SSD 1TB, Wi-Fi integrado y fuente certificada. "
            "Lista para instalar sistema operativo y preparada para futura actualización de GPU."
        ),
        "price": Decimal("849900.00"),
        "stock": 10,
        "category": "PCs Armadas",
        "image_url": "https://imagenes.compragamer.com/productos/pc-amd-ryzen-5-5600gt-16gb-1tb-ssd-wifi-18512-general-a843573c-grn.jpg",
    },
    {
        "name": "PC Gamer AMD Ryzen 7 5700G + 16GB + 1TB NVMe WiFi",
        "description": (
            "Equipo de escritorio versátil de 8 núcleos y 16 hilos ideal para multitarea exigente, edición y gaming fluido. "
            "Integra procesador AMD Ryzen 7 5700G con gráficos Radeon Vega 8, 16GB RAM DDR4 Dual Channel, "
            "SSD M.2 NVMe 1TB, conectividad Wi-Fi y gabinete con flujo de aire optimizado."
        ),
        "price": Decimal("1195000.00"),
        "stock": 8,
        "category": "PCs Armadas",
        "image_url": "https://imagenes.compragamer.com/productos/pc-amd-ryzen-7-5700g-16gb-1tb-ssd-nvme-wifi-18518-general-cbf4057c-grn.jpg",
    },
    {
        "name": "PC Gamer High-End AMD Ryzen 5 9600X + NVIDIA RTX 5060 8GB",
        "description": (
            "Equipo de alto rendimiento con arquitectura Zen 5 y NVIDIA Blackwell para jugar en 1440p con DLSS 4 y Ray Tracing. "
            "Equipada con AMD Ryzen 5 9600X, motherboard B850M Wi-Fi, GPU GeForce RTX 5060 8GB GDDR7, 16GB RAM DDR5, "
            "SSD NVMe 1TB y gabinete panorámico Y40 Cherry de vidrio templado. Se entrega armada y probada."
        ),
        "price": Decimal("2795000.00"),
        "stock": 4,
        "category": "PCs Armadas",
        "image_url": "https://imagenes.compragamer.com/productos/pc-gamer-amd-ryzen-5-9600x-rtx-5060-8gb-y40-cherry-b850m-16gb-1tb-ssd-nvme-wifi-19188-general-f0ff418b-grn.jpg",
    },

    # --- Notebooks ---
    {
        "name": "Notebook ASUS Vivobook 15 15.6\" FHD Ryzen 9 7940HS 16GB",
        "description": (
            "Ultrabook de altísimo desempeño para programación, análisis de datos y creación de contenido. "
            "Equipada con procesador AMD Ryzen 9 7940HS, 16GB RAM DDR5, SSD NVMe 512GB, pantalla 15.6\" Full HD antirreflejo "
            "y diseño delgado de uso profesional."
        ),
        "price": Decimal("1590000.00"),
        "stock": 7,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_0__Notebook_ASUS_Vivobook_15_15.6__FHD_AMD_Ryzen_9_7940HS_16GB_DDR5_SSD_512GB_Free_DOS_M1502XA-BQ011__aa9dae64-grn.jpg",
    },
    {
        "name": "Notebook Gamer HP Victus 15 15.6\" Ryzen 5 7535HS RTX 3050",
        "description": (
            "Laptop gamer equilibrada de 15.6 pulgadas con procesador AMD Ryzen 5 7535HS, 8GB RAM DDR5, "
            "almacenamiento SSD NVMe 512GB y placa dedicada NVIDIA GeForce RTX 3050 para gaming en 1080p y estudio."
        ),
        "price": Decimal("1645000.00"),
        "stock": 8,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/notebook-gamer-hp-victus-15-15-6-amd-ryzen-5-7535hs-8gb-ddr5-ssd-512gb-rtx-3050-20193-general-10dc34a7-grn.jpg",
    },
    {
        "name": "Notebook Gamer Acer Nitro V 15 15.6\" Ryzen 5 7535HS RTX 3050",
        "description": (
            "Diseño sobrio con refrigeración de doble ventilador y Windows 11 preinstalado. "
            "Procesador AMD Ryzen 5 7535HS, 8GB RAM DDR5, SSD NVMe 512GB y GPU NVIDIA GeForce RTX 3050 6GB."
        ),
        "price": Decimal("1695000.00"),
        "stock": 6,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_52944_Notebook_Acer_Nitro_V_15_15.6__AMD_Ryzen_5_7535HS_8GB_DDR5_SSD_512GB_RTX_3050_6GB_Win11_Black_ANV15-41-R6NM_b6bac66b-grn.jpg",
    },
    {
        "name": "Notebook Gamer Acer Nitro Lite 16\" 165Hz i5-13420H RTX 4050",
        "description": (
            "Notebook gamer de 16 pulgadas con panel IPS 165Hz de respuesta rápida y Windows 11. "
            "Equipada con Intel Core i5-13420H, 8GB RAM DDR5, SSD NVMe 512GB y GPU dedicada NVIDIA GeForce RTX 4050 con DLSS 3."
        ),
        "price": Decimal("1760000.00"),
        "stock": 8,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/notebook-gamer-acer-nitro-lite-16-16-intel-core-i5-13420h-8gb-ddr5-ssd-512gb-rtx-20132-general-2beb63bf-grn.jpg",
    },
    {
        "name": "Notebook Gamer Lenovo LOQ 15IAX9 15.6\" i5-12450HX 16GB RTX 4050",
        "description": (
            "Excelente relación precio-rendimiento con Intel Core i5-12450HX, 16GB RAM DDR5, SSD 512GB NVMe "
            "y NVIDIA GeForce RTX 4050. Chasis optimizado para largas sesiones de juego y renderizado."
        ),
        "price": Decimal("1890000.00"),
        "stock": 7,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_53184_Notebook_Gamer_Lenovo_LOQ_15IAX9_15.6__Intel_Core_i5_12450HX_16GB_DDR5_SSD_512GB_RTX_4050_Free_DOS_83GS00VXAR_796cdde9-grn.jpg",
    },
    {
        "name": "Notebook Gamer ASUS TUF Gaming F16 144Hz RTX 3050",
        "description": (
            "Chasis con certificación militar MIL-STD-810H pensado para durabilidad extrema. "
            "Pantalla 16\" FHD+ IPS 144Hz, procesador Intel Core 5 205H, 16GB RAM DDR5, SSD 512GB NVMe y RTX 3050 6GB."
        ),
        "price": Decimal("1975000.00"),
        "stock": 6,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_60154_Notebook_Gamer_ASUS_TUF_Gaming_F16_16__FHD__IPS_144Hz_Intel_Core_5_205H_16GB_DDR5_SSD_512GB_RTX_3050_6GB_Free_DOS_FX607VJR-TU295_815b85bd-grn.jpg",
    },
    {
        "name": "Notebook Gamer ASUS TUF Gaming A16 2.5K 165Hz RTX 5050",
        "description": (
            "Potencia portátil de gama media-alta con pantalla 16\" 2.5K QHD IPS a 165Hz y cobertura sRGB 100%. "
            "Procesador AMD Ryzen 7 260, 16GB RAM DDR5, SSD NVMe 1TB PCIe 4.0 y nueva GPU NVIDIA GeForce RTX 5050."
        ),
        "price": Decimal("3290000.00"),
        "stock": 5,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/notebook-gamer-asus-tuf-gaming-a16-16-2-5k-qhd-ips-165hz-amd-ryzen-7-260-16gb-21652-general-dc569e39-grn.jpg",
    },
    {
        "name": "Notebook Gamer ASUS ROG Strix G18 Mini LED 240Hz RTX 5080",
        "description": (
            "Workstation y bestia gamer definitiva de 18 pulgadas con panel ROG Nebula Mini LED 2.5K 240Hz. "
            "Impulsada por Intel Core Ultra 9 290HX Plus, 32GB RAM DDR5, SSD 1TB PCIe 4.0, GPU NVIDIA GeForce RTX 5080 "
            "y sistema térmico Tri-Fan con metal líquido."
        ),
        "price": Decimal("6820000.00"),
        "stock": 3,
        "category": "Notebooks",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_57129_Notebook_Gamer_ASUS_ROG_Strix_G18_18__Intel_Core_Ultra_9_290HX_Plus_32GB_DDR5_SSD_1TB_RTX_5080_16GB_Win11_G815LW-SA290W_03a6744f-grn.jpg",
    },

    # --- Sillas Gamer ---
    {
        "name": "Silla Gamer Corsair TC100 Relaxed Fabric Negro 2D",
        "description": (
            "Silla ergonómica estilo racing con tapizado en tela suave transpirable, asiento amplio, apoyabrazos 2D, "
            "almohadones lumbar y cervical incluidos y pistón clase 4 con soporte máximo de 120 kg."
        ),
        "price": Decimal("454111.00"),
        "stock": 8,
        "category": "Sillas Gamer",
        "image_url": "https://imagenes.compragamer.com/productos/silla-gamer-corsair-tc100-relaxed-tela-negro-2d-peso-max-120kg-15283-general-d3d4c2b2-grn.jpg",
    },
    {
        "name": "Silla Gamer Cooler Master Caliber R3 Black 2D",
        "description": (
            "Silla gamer ergonómica con estructura reforzada, espuma de alta densidad, apoyabrazos ajustables 2D, "
            "reclinación de 180° y soporte de peso máximo de 150 kg."
        ),
        "price": Decimal("463990.00"),
        "stock": 9,
        "category": "Sillas Gamer",
        "image_url": "https://imagenes.compragamer.com/productos/silla-gamer-cooler-master-caliber-r3-black-2d-peso-max-150kg-21527-general-31921c6c-grn.jpg",
    },
    {
        "name": "Silla Gamer Corsair T3 Rush Fabric Gris/Blanco 4D",
        "description": (
            "Silla gamer premium tapizada en tela transpirable que evita acumulación de calor, apoyabrazos ajustables 4D, "
            "reclinación de hasta 160° y soporte máximo de 120 kg."
        ),
        "price": Decimal("560093.00"),
        "stock": 6,
        "category": "Sillas Gamer",
        "image_url": "https://imagenes.compragamer.com/productos/silla-gamer-corsair-t3-rush-fabric-gris-blanco-4d-peso-max-120kg-14660-general-feea4265-grn.jpg",
    },
    {
        "name": "Silla Gamer Cooler Master Caliber X2 Ash Gray 4D",
        "description": (
            "Gama alta en confort para jornadas extensas: apoyabrazos 4D multidireccionales, cojín lumbar viscoelástico, "
            "base de aluminio y pistón clase 4 certificado hasta 150 kg."
        ),
        "price": Decimal("624500.00"),
        "stock": 5,
        "category": "Sillas Gamer",
        "image_url": "https://imagenes.compragamer.com/productos/silla-gamer-cooler-master-caliber-x2-ash-gray-4d-peso-max-150kg-21529-general-ef44a299-grn.jpg",
    },

    # --- Procesadores ---
    {
        "name": "Procesador AMD Ryzen 5 4500 4.1GHz AM4 + Cooler",
        "description": (
            "Procesador de 6 núcleos y 12 hilos con frecuencia turbo de hasta 4.1GHz para socket AM4. "
            "Incluye disipador Wraith Stealth original de fábrica. Ideal para armados económicos con placa de video dedicada."
        ),
        "price": Decimal("155650.00"),
        "stock": 24,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-5-4500-wraith-stealth-cooler-am4-13604-general-d31c6af9-grn.jpg",
    },
    {
        "name": "Procesador AMD Ryzen 7 5700 4.6GHz AM4 + Cooler",
        "description": (
            "8 núcleos y 16 hilos de alto rendimiento con frecuencia turbo hasta 4.6GHz y TDP de 65W en socket AM4. "
            "Incluye cooler Wraith Stealth original. Excelente para multitarea, edición y gaming."
        ),
        "price": Decimal("250306.00"),
        "stock": 18,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-7-5700-4-6ghz-turbo-am4-wraith-stealth-cooler-15474-general-024f19de-grn.jpg",
    },
    {
        "name": "Procesador AMD Ryzen 7 5700X 4.6GHz AM4",
        "description": (
            "8 núcleos y 16 hilos de alto rendimiento con TDP de 65W, soporte PCIe 4.0 y hasta 4.6GHz Boost. "
            "Excelente para streaming, edición de video y gaming exigente en plataformas AM4 (no incluye cooler)."
        ),
        "price": Decimal("353136.00"),
        "stock": 15,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-7-5700x-4-6ghz-turbo-am4-no-incluye-cooler-13355-general-32298e6a-grn.jpg",
    },
    {
        "name": "Procesador AMD Ryzen 5 7600 5.1GHz AM5 + Cooler",
        "description": (
            "Arquitectura Zen 4 de 6 núcleos / 12 hilos hasta 5.1GHz con soporte nativo para memoria DDR5 y PCIe 5.0. "
            "Incluye gráficos integrados Radeon y cooler Wraith Stealth en caja."
        ),
        "price": Decimal("364177.00"),
        "stock": 18,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-5-7600-5-1ghz-turbo-am5-wraith-stealth-cooler-14309-general-a03f77d6-grn.jpg",
    },
    {
        "name": "Procesador AMD Ryzen 5 9600X 5.4GHz AM5",
        "description": (
            "Nueva arquitectura AMD Zen 5 de 6 núcleos y 12 hilos hasta 5.4GHz Boost en socket AM5 con TDP de 65W. "
            "Rendimiento single-core de última generación para gaming competitivo (requiere cooler)."
        ),
        "price": Decimal("449900.00"),
        "stock": 12,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-5-9600x-5-4ghz-turbo-am5-no-incluye-cooler-16099-general-28de28f0-grn.jpg",
    },
    {
        "name": "Procesador AMD Ryzen 7 7800X3D 5.0GHz AM5 3D V-Cache",
        "description": (
            "Referente absoluto en gaming competitivo gracias a sus 96MB de caché L3 con tecnología AMD 3D V-Cache. "
            "8 núcleos / 16 hilos hasta 5.0GHz, socket AM5 DDR5 y TDP de 120W."
        ),
        "price": Decimal("663153.00"),
        "stock": 9,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-amd-ryzen-7-7800x3d-5-0ghz-turbo-am5-no-incluye-cooler-14664-general-56e3ca6a-grn.jpg",
    },
    {
        "name": "Procesador Intel Core i3-14100F 4.7GHz LGA1700",
        "description": (
            "Procesador Intel de 14ª generación con 4 P-Cores / 8 hilos hasta 4.7GHz Turbo. "
            "Compatible con DDR4 y DDR5 en socket LGA1700. Requiere placa de video dedicada."
        ),
        "price": Decimal("175455.00"),
        "stock": 20,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-intel-core-i3-14100f-4-7ghz-turbo-socket-1700-raptor-lake-15240-general-c22933aa-grn.jpg",
    },
    {
        "name": "Procesador Intel Core i5-12400F 4.4GHz LGA1700",
        "description": (
            "Clásico gamer de 6 P-Cores / 12 hilos hasta 4.4GHz Turbo en socket LGA1700. "
            "Excelente relación precio-rendimiento compatible con DDR4 y DDR5 (requiere GPU dedicada)."
        ),
        "price": Decimal("260370.00"),
        "stock": 18,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-intel-core-i5-12400f-4-4ghz-turbo-socket-1700-alder-lake-12798-general-7cfb4e39-grn.jpg",
    },
    {
        "name": "Procesador Intel Core i5-14400F 4.7GHz LGA1700",
        "description": (
            "10 núcleos híbridos (6 Performance + 4 Efficiency) y 16 hilos con reloj Turbo de hasta 4.7GHz. "
            "Versátil para gaming 1080p/1440p y cargas de productividad en socket LGA1700."
        ),
        "price": Decimal("268316.00"),
        "stock": 16,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-intel-core-i5-14400f-4-7ghz-turbo-socket-1700-raptor-lake-15241-promo-b801be33-grn.jpg",
    },
    {
        "name": "Procesador Intel Core i7-12700 4.9GHz LGA1700",
        "description": (
            "12 núcleos (8P + 4E) y 20 hilos hasta 4.9GHz Turbo con gráficos Intel UHD 770 integrados. "
            "Ideal para estaciones de trabajo, streaming y gaming multitarea."
        ),
        "price": Decimal("529000.00"),
        "stock": 8,
        "category": "Procesadores",
        "image_url": "https://imagenes.compragamer.com/productos/procesador-intel-core-i7-12700-4-9ghz-turbo-socket-1700-alder-lake-13281-general-6a1d331c-grn.jpg",
    },

    # --- Motherboards ---
    {
        "name": "Motherboard Asrock B450M-HDV 4.0 AM4",
        "description": (
            "Placa madre compacta Micro-ATX para procesadores AMD Ryzen AM4 con soporte DDR4, "
            "slot Ultra M.2 NVMe, HDMI/DVI-D/VGA y capacitores sólidos."
        ),
        "price": Decimal("82877.00"),
        "stock": 25,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-asrock-b450m-hdv-4-0-am4-hdmi-m-2-8273-general-c36dd806-grn.jpg",
    },
    {
        "name": "Motherboard Asrock B550M-HDV DDR4 AM4",
        "description": (
            "Motherboard Micro-ATX con chipset AMD B550, soporte PCIe 4.0 x16, Hyper M.2 NVMe y 2 ranuras DDR4."
        ),
        "price": Decimal("121950.00"),
        "stock": 20,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-asrock-b550m-hdv-ddr4-am4-10535-general-0d82b7d2-grn.jpg",
    },
    {
        "name": "Motherboard ASUS PRIME B550M-K AM4",
        "description": (
            "Placa madre Micro-ATX con chipset AMD B550 para procesadores Ryzen AM4. "
            "Cuenta con 4 ranuras DDR4, 2 slots M.2 NVMe (uno PCIe 4.0), ranura PCIe 4.0 x16 y protecciones 5X Protection III."
        ),
        "price": Decimal("141000.00"),
        "stock": 22,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-asus-prime-b550m-k-am4-10585-general-ac53b430-grn.jpg",
    },
    {
        "name": "Motherboard Asrock B550 Phantom Gaming 4 AC WiFi AM4",
        "description": (
            "Motherboard ATX robusta para Ryzen serie 3000/5000 con Wi-Fi AC y Bluetooth integrados. "
            "Soporta 4 módulos DDR4 hasta 4733+ OC, M.2 NVMe PCIe 4.0 y audio Nahimic."
        ),
        "price": Decimal("179500.00"),
        "stock": 12,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-asrock-b550-phantom-gaming-4-ac-am4-wifi-12098-general-d4455097-grn.jpg",
    },
    {
        "name": "Motherboard MSI PRO B650M-B AM5 DDR5",
        "description": (
            "Placa base Micro-ATX para procesadores AMD Ryzen 7000/8000/9000 en socket AM5. "
            "Soporta memoria DDR5 dual-channel, almacenamiento M.2 PCIe 4.0, red LAN 2.5Gbps y disipador M.2 Shield Frozr."
        ),
        "price": Decimal("146000.00"),
        "stock": 19,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-msi-pro-b650m-b-am5-18056-general-1ef99167-grn.jpg",
    },
    {
        "name": "Motherboard ASUS PRIME B650M-A II AM5 DDR5",
        "description": (
            "Micro-ATX AM5 con 4 slots DDR5, doble M.2 PCIe 4.0/5.0, LAN 2.5Gb, Aura Sync RGB y BIOS FlashBack."
        ),
        "price": Decimal("193562.00"),
        "stock": 14,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_42841_Mother_Asrock_B650M_PG_RIPTIDE_WIFI_AM5_DDR5_619dc812-grn.jpg",
    },
    {
        "name": "Motherboard Asrock B650M PG RIPTIDE WIFI AM5 DDR5",
        "description": (
            "Motherboard gamer Micro-ATX AM5 con VRM de 12+2+1 fases, Wi-Fi 6E, 4 slots DDR5 y doble Hyper/Blazing M.2."
        ),
        "price": Decimal("249000.00"),
        "stock": 10,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_42841_Mother_Asrock_B650M_PG_RIPTIDE_WIFI_AM5_DDR5_619dc812-grn.jpg",
    },
    {
        "name": "Motherboard Asrock B650 PRO RS WiFi AM5 DDR5",
        "description": (
            "Motherboard ATX de gama media-alta con VRM de 14+2+1 fases para procesadores Ryzen AM5 exigentes. "
            "Incluye Wi-Fi 6E, 4 slots DDR5, múltiples puertos M.2 PCIe 5.0/4.0 y USB-C frontal."
        ),
        "price": Decimal("299500.00"),
        "stock": 10,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-asrock-b650-pro-rs-wifi-am5-ddr5-19444-general-8976f87f-grn.jpg",
    },
    {
        "name": "Motherboard Gigabyte H610M K DDR4 LGA1700",
        "description": (
            "Solución confiable y compacta Micro-ATX para procesadores Intel Core de 12ª, 13ª y 14ª generación. "
            "2 ranuras DDR4 hasta 3200MHz, 1 puerto M.2 NVMe PCIe 3.0 x4 y Gigabit LAN."
        ),
        "price": Decimal("113000.00"),
        "stock": 25,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-gigabyte-h610m-k-ddr4-lga1700-22425-general-f93ff5f8-grn.jpg",
    },
    {
        "name": "Motherboard Asrock B760M Steel Legend WiFi LGA1700 DDR5",
        "description": (
            "Diseño reforzado Micro-ATX para Intel LGA1700 con soporte DDR5, PCIe 5.0 x16 metálico y Wi-Fi 6E integrado. "
            "Disipadores VRM de aluminio XXL y triple M.2 Hyper."
        ),
        "price": Decimal("266000.00"),
        "stock": 11,
        "category": "Motherboards",
        "image_url": "https://imagenes.compragamer.com/productos/mother-asrock-b760m-steel-legend-wifi-lga1700-ddr5-15610-general-fd549e4e-grn.jpg",
    },

    # --- Placas de Video ---
    {
        "name": "Placa de Video Biostar Radeon RX 580 8GB GDDR5",
        "description": (
            "Placa de video económica de 8GB GDDR5 con bus de 256-bit y 2048 Stream Processors. "
            "Ideal para esports y títulos clásicos en 1080p a precio accesible."
        ),
        "price": Decimal("240160.00"),
        "stock": 14,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-biostar-radeon-rx-580-8gb-gddr5-2048sp-256bit-gaming-20087-general-57ddcf83-grn.jpg",
    },
    {
        "name": "Placa de Video Asrock Radeon RX 7600 8GB GDDR6 Challenger OC",
        "description": (
            "Arquitectura AMD RDNA 3 con 8GB GDDR6, diseño dual-fan silencioso y soporte FSR 3 para gaming fluido en 1080p Ultra."
        ),
        "price": Decimal("466950.00"),
        "stock": 12,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_37048_Placa_de_Video_Asrock_Radeon_RX_7600_8GB_GDDR6_Challenger_OC_200e0ed3-grn.jpg",
    },
    {
        "name": "Placa de Video Gigabyte Radeon RX 7600 8GB GDDR6 Gaming OC",
        "description": (
            "Sistema térmico WINDFORCE triple fan con 8GB GDDR6, ideal para sesiones prolongadas en 1080p a más de 100 FPS."
        ),
        "price": Decimal("529000.00"),
        "stock": 9,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-gigabyte-radeon-rx-7600-8gb-gddr6-gaming-oc-20941-general-a0296bb9-grn.jpg",
    },
    {
        "name": "Placa de Video ASUS DUAL GeForce RTX 3060 12GB GDDR6 OC V2",
        "description": (
            "12GB de VRAM GDDR6 en bus de 192-bit con refrigeración dual-fan Axial-tech y modo 0dB silencioso. "
            "Excelente tanto para gaming 1080p/1440p con DLSS como para renderizado 3D, IA local y edición."
        ),
        "price": Decimal("894400.00"),
        "stock": 9,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-asus-dual-geforce-rtx-3060-12gb-gddr6-oc-v2-12631-general-60bdc8c7-grn.jpg",
    },
    {
        "name": "Placa de Video Gigabyte GeForce RTX 5060 8GB GDDR7 Gaming OC",
        "description": (
            "Nueva arquitectura NVIDIA Blackwell con memoria ultrarrápida GDDR7, interfaz PCIe 5.0 y soporte completo para DLSS 4 "
            "Multi Frame Generation. Eficiencia energética superior para gaming fluido en 1080p y 1440p."
        ),
        "price": Decimal("885729.00"),
        "stock": 11,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-gigabyte-geforce-rtx-5060-8gb-gddr7-gaming-oc-21246-general-c9ba17a6-grn.jpg",
    },
    {
        "name": "Placa de Video ASUS DUAL GeForce RTX 5060 Ti 8GB GDDR7 OC",
        "description": (
            "Versión Ti de la serie RTX 50 con mayor cantidad de núcleos CUDA, Tensor Cores de 5ª generación y memoria GDDR7. "
            "Pensada para 1440p con Ray Tracing activo y creación de contenido acelerada por GPU."
        ),
        "price": Decimal("962500.00"),
        "stock": 7,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-asus-dual-geforce-rtx-5060-ti-8gb-gddr7-oc-17608-general-981c2f6f-grn.jpg",
    },
    {
        "name": "Placa de Video Asrock Radeon RX 9060 XT 16GB GDDR6 Challenger OC",
        "description": (
            "Arquitectura AMD RDNA 4 con generosos 16GB de memoria GDDR6, interfaz PCIe 5.0, salidas HDMI 2.1 y DisplayPort 2.1. "
            "Diseñada para texturas en calidad Ultra sin cuellos de botella de VRAM."
        ),
        "price": Decimal("1259990.00"),
        "stock": 6,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-asrock-radeon-rx-9060-xt-16gb-gddr6-challenger-oc-17960-general-bca840c0-grn.jpg",
    },
    {
        "name": "Placa de Video Asrock Radeon RX 9070 16GB GDDR6 Challenger",
        "description": (
            "GPU gama alta RDNA 4 con 16GB GDDR6 en bus de 256-bit y sistema térmico Challenger de alto flujo. "
            "Rendimiento sobresaliente en 1440p Ultra y 4K con FSR de última generación."
        ),
        "price": Decimal("1496400.00"),
        "stock": 4,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-asrock-radeon-rx-9070-16gb-gddr6-challenger-21819-general-cc5fd381-grn.jpg",
    },
    {
        "name": "Placa de Video MSI GeForce RTX 5070 12GB GDDR7 VENTUS 2X OC",
        "description": (
            "12GB GDDR7 de alta velocidad con arquitectura NVIDIA Blackwell, DLSS 4 y Ray Tracing de 4ª generación. "
            "Potencia ideal para 1440p Ultra y 4K."
        ),
        "price": Decimal("1655050.00"),
        "stock": 5,
        "category": "Placas de Video",
        "image_url": "https://imagenes.compragamer.com/productos/placa-de-video-msi-geforce-rtx-5070-12gb-gddr7-ventus-2x-oc-19267-general-6f36cfb6-grn.jpg",
    },

    # --- Memorias RAM ---
    {
        "name": "Memoria Patriot Viper Steel 8GB DDR4 3200MHz CL16",
        "description": (
            "Módulo DDR4 de 8GB a 3200MHz CL16 con disipador de aluminio gris. Ideal para armados AM4/LGA1700 en Dual Channel."
        ),
        "price": Decimal("124650.00"),
        "stock": 35,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-patriot-viper-ddr4-8gb-3200mhz-steel-cl16-10166-general-d8647ab6-grn.jpg",
    },
    {
        "name": "Memoria Corsair Vengeance LPX 8GB DDR4 3200MHz Black CL16",
        "description": (
            "Módulo DDR4 de perfil bajo 8GB 3200MHz CL16, compatible con disipadores grandes y perfiles Intel XMP 2.0."
        ),
        "price": Decimal("139650.00"),
        "stock": 28,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-corsair-ddr4-8gb-3200mhz-vengeance-lpx-black-cl16-15522-general-92408fb4-grn.jpg",
    },
    {
        "name": "Memoria Corsair Vengeance RGB RS 16GB DDR4 3200MHz CL16",
        "description": (
            "Módulo DDR4 de 16GB a 3200MT/s con latencia CL16, disipador negro anodizado e iluminación RGB dinámica iCUE. "
            "Compatible con plataformas Intel y AMD Ryzen AM4."
        ),
        "price": Decimal("239000.00"),
        "stock": 26,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-corsair-ddr4-16gb-3200mhz-vengeance-rgb-rs-black-cl16-15558-general-e9dc3cc9-grn.jpg",
    },
    {
        "name": "Memoria Adata XPG Gammix D35 16GB DDR4 3200MHz Black CL16",
        "description": (
            "Módulo DDR4 de 16GB a 3200MHz CL16 con perfil compacto triangular, probado para máxima estabilidad en gaming."
        ),
        "price": Decimal("229500.00"),
        "stock": 24,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_44486_Memoria_Adata_DDR4_16GB_3200MHz_XPG_Gammix_D35_Black_CL16_c41a1740-grn.jpg",
    },
    {
        "name": "Memoria Team T-Create 32GB (2x16GB) DDR4 3200MHz White",
        "description": (
            "Kit Dual Channel de 32GB DDR4 (2x16GB) a 3200MHz optimizado para creadores de contenido, edición y multitarea."
        ),
        "price": Decimal("489000.00"),
        "stock": 14,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-team-ddr4-32gb-2x16gb-3200mhz-t-create-white-11017-general-fa17e8a7-grn.jpg",
    },
    {
        "name": "Memoria Patriot Viper Black 16GB DDR5 6000MHz CL30",
        "description": (
            "Módulo DDR5 de 16GB a 6000MHz con baja latencia CL30 y soporte dual Intel XMP 3.0 / AMD EXPO."
        ),
        "price": Decimal("536450.00"),
        "stock": 18,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-patriot-ddr5-16gb-6000mhz-viper-black-cl30-intel-xmp-3-0-amd-expo-16693-general-68734e94-grn.jpg",
    },
    {
        "name": "Memoria Corsair Vengeance 16GB DDR5 6000MHz CL38 Grey",
        "description": (
            "Módulo DDR5 de 16GB a 6000MT/s compatible con AMD EXPO e Intel XMP 3.0 con regulación de voltaje integrada."
        ),
        "price": Decimal("559000.00"),
        "stock": 16,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-corsair-ddr5-16gb-6000mhz-vengeance-cl38-grey-intel-xmp-3-0-amd-expo-21573-general-cbb6e339-grn.jpg",
    },
    {
        "name": "Memoria Team T-Force Delta RGB 32GB (2x16GB) DDR5 6000MHz CL30",
        "description": (
            "Kit Dual Channel de 32GB DDR5 a 6000MHz con baja latencia CL30 e iluminación ARGB de 120° en color blanco. "
            "Soporte certificado para perfiles AMD EXPO e Intel XMP 3.0."
        ),
        "price": Decimal("1064253.00"),
        "stock": 10,
        "category": "Memorias RAM",
        "image_url": "https://imagenes.compragamer.com/productos/memoria-team-ddr5-32gb-2x16gb-6000mhz-t-force-delta-rgb-white-cl30-19408-general-a862f750-grn.jpg",
    },

    # --- Almacenamiento ---
    {
        "name": "SSD Kingston A400 240GB SATA 2.5\"",
        "description": (
            "Disco sólido SATA III de 2.5\" y 240GB hasta 500MB/s, ideal como unidad secundaria o actualización económica."
        ),
        "price": Decimal("59900.00"),
        "stock": 30,
        "category": "Almacenamiento",
        "image_url": "https://imagenes.compragamer.com/productos/disco-solido-ssd-kingston-240gb-a400-sata-500mb-s-6491-general-72da0a53-grn.jpg",
    },
    {
        "name": "SSD M.2 NVMe Kingston NV3 500GB PCIe 4.0 5000MB/s",
        "description": (
            "Unidad M.2 2280 NVMe PCIe 4.0 de 500GB con lectura hasta 5000 MB/s para arranque instantáneo del sistema."
        ),
        "price": Decimal("181150.00"),
        "stock": 24,
        "category": "Almacenamiento",
        "image_url": "https://imagenes.compragamer.com/productos/disco-solido-ssd-m-2-kingston-500gb-nv3-5000mb-s-nvme-pci-e-gen4-x4-20214-general-46095d59-grn.jpg",
    },
    {
        "name": "SSD M.2 NVMe Kingston NV3 1TB PCIe 4.0 6000MB/s",
        "description": (
            "Unidad de estado sólido M.2 2280 NVMe PCIe 4.0 x4 de 1TB con velocidades de lectura de hasta 6000 MB/s. "
            "Ideal para reducir tiempos de carga en juegos pesados, sistema operativo y edición."
        ),
        "price": Decimal("289990.00"),
        "stock": 28,
        "category": "Almacenamiento",
        "image_url": "https://imagenes.compragamer.com/productos/disco-solido-ssd-m-2-kingston-1tb-nv3-6000mb-s-nvme-pci-e-gen4-x4-16872-general-972c054c-grn.jpg",
    },
    {
        "name": "SSD M.2 NVMe WD Blue SN5100 1TB PCIe 4.0 7100MB/s",
        "description": (
            "Almacenamiento NVMe Gen4 de 1TB con picos de lectura secuencial de hasta 7100 MB/s y tecnología nCache 4.0. "
            "Diseñado para PCs gamer y estaciones de trabajo de respuesta instantánea."
        ),
        "price": Decimal("337600.00"),
        "stock": 18,
        "category": "Almacenamiento",
        "image_url": "https://imagenes.compragamer.com/productos/disco-solido-ssd-m-2-wd-1tb-blue-sn5100-7100mb-s-nvme-pci-e-gen4-x4-19534-general-afc8cfee-grn.jpg",
    },
    {
        "name": "SSD M.2 NVMe Kingston NV3 2TB PCIe 4.0 6000MB/s",
        "description": (
            "Gran capacidad de 2TB en formato M.2 2280 NVMe PCIe Gen4 x4 con velocidades de hasta 6000 MB/s."
        ),
        "price": Decimal("539000.00"),
        "stock": 12,
        "category": "Almacenamiento",
        "image_url": "https://imagenes.compragamer.com/productos/disco-solido-ssd-m-2-kingston-2tb-nv3-6000mb-s-nvme-pcie-gen4-x4-16934-general-d43334a4-grn.jpg",
    },
    {
        "name": "Disco Rígido WD 2TB Purple SATA 3.5\"",
        "description": (
            "Disco rígido mecánico de 2TB SATA III de alta durabilidad para almacenamiento masivo de archivos y backups."
        ),
        "price": Decimal("328910.00"),
        "stock": 15,
        "category": "Almacenamiento",
        "image_url": "https://imagenes.compragamer.com/productos/disco-rigido-wd-2tb-purple-64mb-sata-5400rpm-21579-general-c1c89cda-grn.jpg",
    },

    # --- Fuentes ---
    {
        "name": "Fuente Gigabyte 650W 80 Plus Silver GP-P650SS ATX 3.1",
        "description": (
            "Fuente de alimentación de 650W con certificación 80 Plus Silver, estándar ATX 3.1 y protecciones eléctricas completas."
        ),
        "price": Decimal("82500.00"),
        "stock": 20,
        "category": "Fuentes",
        "image_url": "https://imagenes.compragamer.com/productos/fuente-gigabyte-650w-80-plus-silver-gp-p650ss-atx-3-1-black-17387-general-b28f116a.jpg",
    },
    {
        "name": "Fuente Antec 750W 80 Plus Bronze ATX 3.1",
        "description": (
            "Fuente de alimentación ATX 3.1 de 750W reales con certificación 80 Plus Bronze, PFC activo y protecciones "
            "eléctricas completas (OVP, UVP, SCP, OPP). Ventilador silencioso de 120mm."
        ),
        "price": Decimal("87990.00"),
        "stock": 21,
        "category": "Fuentes",
        "image_url": "https://imagenes.compragamer.com/productos/fuente-antec-750w-80-plus-bronze-atx-3-1-pcie-5-1-csk750dc-ar-18258-general-369be740-grn.jpg",
    },
    {
        "name": "Fuente DeepCool 750W 80 Plus Silver PF750D V2 ATX 3.1",
        "description": (
            "750W certificados 80 Plus Silver con cableado PCIe 5.1 nativo, regulación DC-DC y ventilador silencioso."
        ),
        "price": Decimal("99500.00"),
        "stock": 16,
        "category": "Fuentes",
        "image_url": "https://imagenes.compragamer.com/productos/fuente-deepcool-750w-80-plus-silver-pf750d-v2-atx-3-1-pcie-5-1-22411-general-180546ca-grn.jpg",
    },
    {
        "name": "Fuente Asrock Steel Legend 850W 80 Plus Gold Full Modular ATX 3.1",
        "description": (
            "Fuente Full Modular de 850W con certificación 80 Plus Gold / Cybenetics Platinum, estándar ATX 3.1 y conector nativo "
            "PCIe 5.1 (12V-2x6) para placas de video de última generación. Capacitores 100% japoneses."
        ),
        "price": Decimal("160553.00"),
        "stock": 13,
        "category": "Fuentes",
        "image_url": "https://imagenes.compragamer.com/productos/fuente-asrock-850w-80-plus-gold-steel-legend-full-modular-atx-3-1-pcie-5-1-18172-general-5dafc222-grn.jpg",
    },
    {
        "name": "Fuente Corsair RM850x SHIFT 850W Gold Full Modular ATX 3.1",
        "description": (
            "Conectores modulares laterales innovadores SHIFT, certificación Cybenetics Gold, modo Zero RPM y cable PCIe 5.1."
        ),
        "price": Decimal("224000.00"),
        "stock": 9,
        "category": "Fuentes",
        "image_url": "https://imagenes.compragamer.com/productos/fuente-corsair-850w-cybenetics-gold-rm850x-shift-full-modular-atx-3-1-pcie-5-1-s-22482-general-43b8855d-grn.jpg",
    },
    {
        "name": "Fuente Asrock Steel Legend 1000W 80 Plus Gold Full Modular ATX 3.1",
        "description": (
            "Potencia de 1000W Full Modular 80 Plus Gold ATX 3.1 / PCIe 5.1 lista para GPUs tope de gama y overclock."
        ),
        "price": Decimal("219000.00"),
        "stock": 7,
        "category": "Fuentes",
        "image_url": "https://imagenes.compragamer.com/productos/fuente-asrock-1000w-80-plus-gold-steel-legend-full-modular-atx-3-1-pcie-5-1-18171-general-55f05b3c-grn.jpg",
    },

    # --- Gabinetes y Cooling ---
    {
        "name": "Gabinete Antec VX310 RGB Black ATX (4x120mm Vidrio Templado)",
        "description": (
            "Gabinete ATX / Micro-ATX / Mini-ITX con 4 ventiladores RGB de 120mm incluidos y panel lateral de vidrio templado."
        ),
        "price": Decimal("52900.00"),
        "stock": 22,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/gabinete-antec-vx310-rgb-black-4x120mm-vidrio-templado-18607-general-a225dfc9-grn.jpg",
    },
    {
        "name": "Gabinete Thermaltake S100 White Micro-ATX Vidrio Templado",
        "description": (
            "Chasis elegante Micro-ATX / Mini-ITX en blanco nieve con puerta abisagrada de vidrio templado."
        ),
        "price": Decimal("69890.00"),
        "stock": 14,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/gabinete-thermaltake-s100-white-vidrio-templado-14107-general-c7249f9f-grn.jpg",
    },
    {
        "name": "Gabinete DeepCool CC550 4F ARGB Vidrio Templado",
        "description": (
            "Gabinete Mid-Tower ATX con 4 ventiladores ARGB de 120mm preinstalados, panel lateral de vidrio templado "
            "y excelente caudal de aire frontal para setups gamer."
        ),
        "price": Decimal("89500.00"),
        "stock": 15,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/gabinete-deepcool-cc550-4f-argb-4x120mm-argb-fans-vidrio-templado-20799-general-66932ba1-grn.jpg",
    },
    {
        "name": "Gabinete Corsair FRAME 4000D ARGB White ATX",
        "description": (
            "Gabinete Mid-Tower ATX modular en color blanco con panel lateral de vidrio templado, frontal mesh de alto flujo de aire "
            "y 3 ventiladores RS120 ARGB preinstalados. Amplio espacio para GPUs largas y radiadores de 360mm."
        ),
        "price": Decimal("171550.00"),
        "stock": 12,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/gabinete-corsair-frame-4000d-argb-3x120mm-argb-rs120-fans-tg-modular-white-atx-17876-general-135fbe37-grn.jpg",
    },
    {
        "name": "Gabinete Antec C6 Curve ARGB Vidrio Templado Curvo",
        "description": (
            "Diseño panorámico de vidrio templado curvo con soporte ATX / Micro-ATX y 3 ventiladores ARGB incluidos."
        ),
        "price": Decimal("179000.00"),
        "stock": 9,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/gabinete-antec-c6-curve-argb-2x120mm-argb-1x140-fans-argb-fans-vidrio-templado-21768-general-3899c55c-grn.jpg",
    },
    {
        "name": "Water Cooler ID-Cooling FX120 ARGB 120mm",
        "description": (
            "Sistema de refrigeración líquida All-in-One de 120mm con bomba de alto caudal, iluminación ARGB sincronizable "
            "y compatibilidad universal con sockets AMD AM4/AM5 e Intel LGA1700/1851."
        ),
        "price": Decimal("64990.00"),
        "stock": 17,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/cooler-cpu-id-cooling-fx120-argb-18475-general-e6ba1dbe-grn.jpg",
    },
    {
        "name": "Water Cooler DeepCool LE720 360mm ARGB Black",
        "description": (
            "Refrigeración líquida AIO de 360mm con tecnología anti-fugas, 3 ventiladores ARGB y gran capacidad de disipación "
            "para CPUs de alto TDP en sockets AM4, AM5 y LGA1700."
        ),
        "price": Decimal("98500.00"),
        "stock": 11,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/cooler-cpu-deepcool-le720-360-argb-black-water-cooler-15099-general-11b7b8ed-grn.jpg",
    },
    {
        "name": "Cooler CPU Aire DeepCool AK620 G2 Digital NYX",
        "description": (
            "Disipador por aire doble torre de alto rendimiento con pantalla digital de temperatura en tiempo real "
            "compatible con AM4, AM5 y LGA1700."
        ),
        "price": Decimal("163780.00"),
        "stock": 8,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/cooler-cpu-deepcool-ak620-g2-digital-nyx-display-ctt-2-0-19544-general-63c6f003-grn.jpg",
    },
    {
        "name": "Water Cooler Lian Li HydroShift II LCD-C 360R ARGB",
        "description": (
            "Refrigeración líquida de 360mm de gama entusiasta con pantalla LCD integrada en la bomba para monitoreo de "
            "temperaturas y personalización visual, radiador de alta densidad y tubos laterales ocultos."
        ),
        "price": Decimal("289000.00"),
        "stock": 5,
        "category": "Gabinetes y Cooling",
        "image_url": "https://imagenes.compragamer.com/productos/cooler-cpu-lian-li-hydroshift-ii-lcd-c-360r-black-lcd-screen-water-cooler-20347-general-9fe4aacc-grn.jpg",
    },

    # --- Monitores ---
    {
        "name": "Monitor Gamer KTC 24DY751 23.8\" IPS 144Hz FHD",
        "description": (
            "Monitor gamer de 23.8 pulgadas con resolución Full HD (1920x1080), panel IPS de ángulos amplios y tasa de refresco "
            "de 144Hz con FreeSync / G-Sync Compatible."
        ),
        "price": Decimal("164900.00"),
        "stock": 16,
        "category": "Monitores",
        "image_url": "https://imagenes.compragamer.com/productos/monitor-gamer-ktc-24dy751-23-8-fhd-ips-144hz-freesync-premium-g-sync-21543-general-2db09bcf-grn.jpg",
    },
    {
        "name": "Monitor Gamer ViewSonic VX2429 24\" IPS 200Hz FHD",
        "description": (
            "Pantalla de 24 pulgadas Full HD con panel IPS ultrarrápido de 200Hz, tiempo de respuesta de 1ms MPRT y "
            "tecnología Eye Care sin parpadeo para sesiones competitivas."
        ),
        "price": Decimal("215344.00"),
        "stock": 11,
        "category": "Monitores",
        "image_url": "https://imagenes.compragamer.com/productos/monitor-gamer-viewsonic-vx2429-24-1080p-ips-200hz-freesync-premium-ficha-de-18328-general-3c6ce4ea-grn.jpg",
    },
    {
        "name": "Monitor Gamer ASUS VA279HG-J 27\" FHD IPS 120Hz 1ms",
        "description": (
            "Monitor de 27 pulgadas Full HD con panel IPS, tasa de refresco de 120Hz, 1ms MPRT y Adaptive-Sync "
            "para trabajo cómodo y gaming fluido."
        ),
        "price": Decimal("238000.00"),
        "stock": 10,
        "category": "Monitores",
        "image_url": "https://imagenes.compragamer.com/productos/monitor-gamer-asus-va279hg-j-27-fhd-ips-120hz-1ms-adaptive-sync-22618-general-54c43cd8-grn.jpg",
    },
    {
        "name": "Monitor Gamer Samsung Odyssey G4 25\" FHD 300Hz",
        "description": (
            "Velocidad extrema de 300Hz para shooters competitivos en 25 pulgadas Full HD, base ergonómica pivotante "
            "y compatibilidad G-Sync / FreeSync."
        ),
        "price": Decimal("359000.00"),
        "stock": 7,
        "category": "Monitores",
        "image_url": "https://imagenes.compragamer.com/productos/monitor-gamer-samsung-odyssey-g4-s25hg400el-25-fhd-300hz-ls25hg400elxzb-20312-general-3a407389-grn.jpg",
    },
    {
        "name": "Monitor Gamer Samsung Odyssey G5 27\" QHD IPS 180Hz",
        "description": (
            "Resolución QHD (2560x1440) en 27 pulgadas sobre panel Fast IPS de 180Hz, 1ms y HDR400. "
            "Combina nitidez profesional para trabajo con fluidez competitiva."
        ),
        "price": Decimal("391741.00"),
        "stock": 8,
        "category": "Monitores",
        "image_url": "https://imagenes.compragamer.com/productos/monitor-gamer-samsung-odyssey-g5-s27fg500el-27-qhd-ips-180hz-has-ls27fg500elxzb-20310-general-b31edb82-grn.jpg",
    },

    # --- Periféricos ---
    {
        "name": "Teclado Mecánico Redragon Kumara K552 RGB Español",
        "description": (
            "Teclado mecánico compacto TKL (sin pad numérico) con switches Outemu Red lineales silenciosos, "
            "chasis reforzado en acero, retroiluminación RGB configurable y layout Español con Ñ."
        ),
        "price": Decimal("49900.00"),
        "stock": 35,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/teclado-mecanico-redragon-kumara-k552-rgb-white-outemu-red-esp-11112-general-0c5a9a7f-grn.jpg",
    },
    {
        "name": "Teclado Mecánico Corsair K65 Mini RGB Cherry MX Speed",
        "description": (
            "Teclado mecánico compacto 60% con switches Cherry MX Speed Silver de actuación ultrarrápida, "
            "cable USB-C desmontable e iluminación RGB por tecla mediante Corsair iCUE."
        ),
        "price": Decimal("189000.00"),
        "stock": 14,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/teclado-mecanico-corsair-k65-mini-swtich-cherry-mx-speed-black-rgb-icue-60-usb-c-15978-general-f5ba094f-grn.jpg",
    },
    {
        "name": "Combo Logitech MK880 Teclado + Mouse Wireless Black",
        "description": (
            "Kit inalámbrico multi-dispositivo de teclado de tamaño completo y mouse ergonómico silencioso "
            "con receptor USB Logi Bolt y Bluetooth para oficina o home office."
        ),
        "price": Decimal("94500.00"),
        "stock": 18,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/combo-logitech-teclado-mouse-mk880-wireless-black-21663-general-17169223-grn.jpg",
    },
    {
        "name": "Mouse Gamer Logitech G203 Lightsync RGB 8000 DPI",
        "description": (
            "Mouse clásico liviano con sensor óptico de grado gamer hasta 8.000 DPI, sistema de tensión de botones por resorte "
            "y 6 botones programables mediante Logitech G HUB."
        ),
        "price": Decimal("29550.00"),
        "stock": 40,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/mouse-logitech-g203-lightsync-rgb-black-10078-general-29031c90-grn.jpg",
    },
    {
        "name": "Mouse Gamer Logitech G502 Hero 25K",
        "description": (
            "Sensor óptico HERO 25K de precisión submicrónica sin suavizado, 11 botones programables, rueda de desplazamiento "
            "dual hiperrápida y sistema de pesas ajustables."
        ),
        "price": Decimal("73000.00"),
        "stock": 22,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/mouse-logitech-g502-gaming-high-performance-lightsync-hero-25k-121g-rgb-12787-general-8f178c2d-grn.jpg",
    },
    {
        "name": "Auriculares HyperX Cloud Stinger 2 White DTS Spatial",
        "description": (
            "Headset gamer liviano con drivers direccionales de 50mm, audio espacial DTS Headphone:X, almohadillas de espuma "
            "viscoelástica y micrófono abatible con cancelación de ruido."
        ),
        "price": Decimal("89540.00"),
        "stock": 19,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/auriculares-hyperx-cloud-stinger-2-white-19497-general-f47b1981-grn.jpg",
    },
    {
        "name": "Auriculares Corsair HS80 Premium Dolby Atmos 7.1 RGB",
        "description": (
            "Auriculares con sonido espacial Dolby Atmos 7.1, micrófono omnidireccional calidad broadcast "
            "y diadema flotante de aluminio reforzado con almohadillas de tela respirable."
        ),
        "price": Decimal("279000.00"),
        "stock": 11,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/auriculares-corsair-hs80-premium-dolby-atmos-7-1-white-rgb-14392-general-95b4483a-grn.jpg",
    },
    {
        "name": "Auriculares Logitech Pro X3 Lightspeed Wireless",
        "description": (
            "Headset profesional inalámbrico 2.4GHz Lightspeed + Bluetooth 5.3 con transductores de grafeno, "
            "sonido espacial DTS y micrófono desmontable con tecnología Blue VO!CE."
        ),
        "price": Decimal("345000.00"),
        "stock": 8,
        "category": "Periféricos",
        "image_url": "https://imagenes.compragamer.com/productos/auriculares-logitech-pro-x3-lightspeed-wireless-2-4ghz-bluetooth-5-3-magenta-dts-22392-general-93be7949-grn.jpg",
    },
]


def seed() -> None:
    """Idempotently seed the default admin account and replace catalog with CompraGamer/Katech products."""
    db = SessionLocal()
    try:
        admin_email = "admin@tienda.com"
        admin = db.query(User).filter(User.email == admin_email).first()
        if admin is None:
            admin = User(
                email=admin_email,
                password_hash=hash_password("Admin1234!"),
                full_name="Store Administrator",
                role=UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)

        new_names = {item["name"] for item in SEED_PRODUCTS}
        referenced_ids = {
            pid for (pid,) in db.query(OrderItem.product_id).distinct().all()
        } | {pid for (pid,) in db.query(CartItem.product_id).distinct().all()}

        existing_products = db.query(Product).all()
        by_name: dict[str, Product] = {}
        for prod in existing_products:
            if prod.name not in new_names:
                if prod.id in referenced_ids:
                    prod.is_active = False
                else:
                    db.delete(prod)
            else:
                by_name[prod.name] = prod

        for item in SEED_PRODUCTS:
            if item["name"] in by_name:
                existing = by_name[item["name"]]
                existing.description = item["description"]
                existing.price = item["price"]
                existing.stock = item["stock"]
                existing.category = item["category"]
                existing.image_url = item["image_url"]
                existing.is_active = True
            else:
                db.add(Product(**item, is_active=True))

        db.commit()
        print(f"Seed completed successfully with {len(SEED_PRODUCTS)} unique catalog products.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
