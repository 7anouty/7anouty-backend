--
-- PostgreSQL database dump
--

-- Dumped from database version 17.5 (Debian 17.5-1.pgdg120+1)
-- Dumped by pg_dump version 17.5

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: CategorieProduit; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CategorieProduit" AS ENUM (
    'LAITIER',
    'BOISSON',
    'BOULANGERIE',
    'EPICERIE',
    'FRUITS_LEGUMES',
    'VIANDE',
    'SURGELE',
    'SNACK'
);


--
-- Name: Composants; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Composants" AS ENUM (
    'Eau',
    'Sucre',
    'Arome',
    'Colorant',
    'Sel',
    'Huile végétale',
    'Lait',
    'Beurre',
    'Œufs',
    'Gelatine',
    'Farine',
    'Gluten',
    'Noix',
    'Poisson'
);


--
-- Name: CouponStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CouponStatus" AS ENUM (
    'ACTIVE',
    'USED',
    'EXPIRED'
);


--
-- Name: Emplacement; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Emplacement" AS ENUM (
    'C1',
    'C2',
    'C3',
    'C4',
    'C5',
    'C6',
    'C7',
    'C8'
);


--
-- Name: EvenementProduit; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."EvenementProduit" AS ENUM (
    'NORMAL',
    'RAMADAN',
    'VENDREDI',
    'EID'
);


--
-- Name: PointsTransactionType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PointsTransactionType" AS ENUM (
    'EARN',
    'SPEND',
    'ADJUST'
);


--
-- Name: Poste; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Poste" AS ENUM (
    'Agent De securite',
    'Caissier',
    'Responsable de rayon'
);


--
-- Name: PreferenceAlimentaire; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PreferenceAlimentaire" AS ENUM (
    'BIO',
    'VEGAN',
    'VEGETARIEN',
    'SANS_GLUTEN',
    'SANS_SUCRE',
    'SANS_LACTOSE'
);


--
-- Name: RoleUtilisateur; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."RoleUtilisateur" AS ENUM (
    'Client',
    'Gerant',
    'Employe'
);


--
-- Name: StatutOrder; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."StatutOrder" AS ENUM (
    'EN_ATTENTE_PAIEMENT',
    'PAYE',
    'ECHEC_PAIEMENT',
    'ANNULE'
);


--
-- Name: TypeNotif; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TypeNotif" AS ENUM (
    'Succes',
    'Fail',
    'Recommendation'
);


--
-- Name: TypeOffre; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TypeOffre" AS ENUM (
    'Promotion',
    'Reduction'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: CADDIE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CADDIE" (
    "idCaddie" text NOT NULL,
    "dateCreation" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: CHAT_MESSAGE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CHAT_MESSAGE" (
    "idMessage" text NOT NULL,
    "idSession" text NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: CHAT_SESSION; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CHAT_SESSION" (
    "idSession" text NOT NULL,
    "idUtilisateur" text NOT NULL,
    title text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: CLIENT; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CLIENT" (
    "idClient" text NOT NULL,
    "idUtilisateur" text NOT NULL,
    "vectorEmbeddingsC" double precision[],
    allergies public."Composants"[],
    "preferencesAlimentaires" public."PreferenceAlimentaire"[] DEFAULT ARRAY[]::public."PreferenceAlimentaire"[],
    points integer DEFAULT 0 NOT NULL,
    solde double precision DEFAULT 0 NOT NULL
);


--
-- Name: CLIENT_CADDIE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CLIENT_CADDIE" (
    "idClient" text NOT NULL,
    "idCaddie" text NOT NULL
);


--
-- Name: CLIENT_COUPON; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CLIENT_COUPON" (
    "idCoupon" text NOT NULL,
    code text NOT NULL,
    "idClient" text NOT NULL,
    "idReward" text NOT NULL,
    status public."CouponStatus" DEFAULT 'ACTIVE'::public."CouponStatus" NOT NULL,
    "issuedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expiresAt" timestamp(3) without time zone,
    "usedAt" timestamp(3) without time zone
);


--
-- Name: CLIENT_LISTACHATS; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CLIENT_LISTACHATS" (
    "idClient" text NOT NULL,
    "idList" text NOT NULL
);


--
-- Name: CLIENT_PRODUIT; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CLIENT_PRODUIT" (
    "idClientProduit" text NOT NULL,
    "idClient" text NOT NULL,
    "idProduit" text NOT NULL,
    note integer NOT NULL
);


--
-- Name: EMPLOYE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."EMPLOYE" (
    "idEmploye" text NOT NULL,
    "idUtilisateur" text NOT NULL,
    "idGerant" text NOT NULL,
    poste public."Poste" NOT NULL
);


--
-- Name: FIDELITE_REWARD; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."FIDELITE_REWARD" (
    "idReward" text NOT NULL,
    titre text NOT NULL,
    description text,
    "pointsCost" integer NOT NULL,
    "discountPercent" integer NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "validFrom" date,
    "validTo" date,
    "expiresInDays" integer DEFAULT 30,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: GERANT; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."GERANT" (
    "idGerant" text NOT NULL,
    "idUtilisateur" text NOT NULL
);


--
-- Name: LISTACHATS; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."LISTACHATS" (
    "idList" text NOT NULL
);


--
-- Name: NOTIFICATION; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."NOTIFICATION" (
    "idNotif" text NOT NULL,
    "idClient" text NOT NULL,
    titre text NOT NULL,
    contenu text NOT NULL,
    "dateNotif" date NOT NULL,
    "estLue" boolean DEFAULT false NOT NULL,
    type public."TypeNotif" NOT NULL
);


--
-- Name: NOTIFICATION_OFFRE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."NOTIFICATION_OFFRE" (
    "idNotif" text NOT NULL,
    "idOffre" text NOT NULL
);


--
-- Name: OFFRE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."OFFRE" (
    "idOffre" text NOT NULL,
    "dateDebut" date NOT NULL,
    "dateFin" date NOT NULL,
    "tauxReduction" double precision,
    "prixPromo" double precision,
    "typeOffre" public."TypeOffre" NOT NULL
);


--
-- Name: PANIER; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PANIER" (
    "idPanier" text NOT NULL,
    "idClient" text NOT NULL,
    "dateCreation" date DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "idCaddie" text,
    "poidsTotale" double precision NOT NULL
);


--
-- Name: POINTS_TRANSACTION; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."POINTS_TRANSACTION" (
    "idTxn" text NOT NULL,
    "idClient" text NOT NULL,
    type public."PointsTransactionType" NOT NULL,
    points integer NOT NULL,
    "balanceAfter" integer NOT NULL,
    source text,
    "refId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: PRODUIT; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PRODUIT" (
    "idProduit" text NOT NULL,
    "nomProduit" text NOT NULL,
    "barcodeP" text NOT NULL,
    "prixP" double precision NOT NULL,
    "imageP" text,
    instock boolean DEFAULT true NOT NULL,
    quantite integer DEFAULT 0 NOT NULL,
    poids double precision NOT NULL,
    "idGerant" text NOT NULL,
    rayon public."Emplacement" NOT NULL,
    ingredients public."Composants"[],
    "vectorEmbeddingsP" double precision[],
    categorie public."CategorieProduit" NOT NULL,
    "labelsAlimentaires" public."PreferenceAlimentaire"[] DEFAULT ARRAY[]::public."PreferenceAlimentaire"[],
    "noteGenerale" double precision NOT NULL,
    evenement public."EvenementProduit" DEFAULT 'NORMAL'::public."EvenementProduit" NOT NULL
);


--
-- Name: PRODUIT_OFFRE; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PRODUIT_OFFRE" (
    "idProduit" text NOT NULL,
    "idOffre" text NOT NULL
);


--
-- Name: PRODUIT_PANIER; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PRODUIT_PANIER" (
    "idProduitPanier" text NOT NULL,
    "idProduit" text NOT NULL,
    "idPanier" text NOT NULL,
    qte integer NOT NULL,
    "prixUnitaire" double precision NOT NULL
);


--
-- Name: RECOMMANDATION; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RECOMMANDATION" (
    "idRec" text NOT NULL,
    "idClient" text NOT NULL,
    "scoreAffinite" double precision NOT NULL,
    "dateGeneration" date NOT NULL,
    "estConsulte" boolean DEFAULT false NOT NULL,
    summary text
);


--
-- Name: RECOMMANDATION_PRODUIT; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RECOMMANDATION_PRODUIT" (
    "idRec" text NOT NULL,
    "idProduit" text NOT NULL
);


--
-- Name: RECU; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RECU" (
    "idRecu" text NOT NULL,
    "numRecu" text NOT NULL,
    "idTransaction" text NOT NULL,
    "dateR" date NOT NULL,
    "heureR" time(0) without time zone NOT NULL,
    prix_total double precision NOT NULL
);


--
-- Name: RECU_PANIER; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RECU_PANIER" (
    "idRecu" text NOT NULL,
    "idPanier" text NOT NULL
);


--
-- Name: UTILISATEUR; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."UTILISATEUR" (
    "idUtilisateur" text NOT NULL,
    nom text NOT NULL,
    prenom text NOT NULL,
    email text NOT NULL,
    "numTelephone" text NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    role public."RoleUtilisateur" NOT NULL,
    "emailVerificationExpires" timestamp(3) without time zone,
    "emailVerificationToken" text,
    "emailVerified" boolean DEFAULT false NOT NULL
);


--
-- Name: WEIGHT_READING; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."WEIGHT_READING" (
    "idWeightReading" text NOT NULL,
    "idCaddie" text NOT NULL,
    "weightKg" double precision NOT NULL,
    "rawWeight" double precision,
    "isStable" boolean DEFAULT true NOT NULL,
    source text DEFAULT 'HX711'::text,
    "capturedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: _ClientPreferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."_ClientPreferences" (
    "A" text NOT NULL,
    "B" text NOT NULL
);


--
-- Name: _ListAchatsProduits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."_ListAchatsProduits" (
    "A" text NOT NULL,
    "B" text NOT NULL
);


--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id_order text NOT NULL,
    id_client text NOT NULL,
    id_panier text NOT NULL,
    montant double precision NOT NULL,
    statut public."StatutOrder" DEFAULT 'EN_ATTENTE_PAIEMENT'::public."StatutOrder" NOT NULL,
    chargily_checkout_id text,
    chargily_checkout_url text,
    chargily_payment_id text,
    paid_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


--
-- Data for Name: CADDIE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CADDIE" ("idCaddie", "dateCreation") FROM stdin;
cmn09rb240000v0wj8wxlpr0z	2026-03-21 11:53:14.428
cmoa8uqew000234wj9qm67lwf	2026-04-22 16:05:18.776
cmoa8ur9f000334wje2isgh8c	2026-04-22 16:05:19.875
cmoa8urxy000434wjtitwr3mj	2026-04-22 16:05:20.758
\.


--
-- Data for Name: CHAT_MESSAGE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CHAT_MESSAGE" ("idMessage", "idSession", role, content, "createdAt") FROM stdin;
cmnno4vz300011eeps76a2ug2	cmnno4vwi00001eep44lpgme8	user	Salam, wach kayen promo?	2026-04-06 20:54:24.735
cmnno5gjc00031eeppxs0ju0e	cmnno5gj300021eep3g8t2spd	user	Salam, wach kayen promo?	2026-04-06 20:54:51.384
cmnno5ibq00051eep6f64wg2s	cmnno5ibk00041eep7vzg4p0f	user	Salam, wach kayen promo?	2026-04-06 20:54:53.702
cmnno5rt100071eepnvjjbb9j	cmnno5rso00061eepfhince6i	user	Salam, wach kayen promo lyoum?	2026-04-06 20:55:05.989
cmnnps1x700011xfu34ga197k	cmnnps1v900001xfuboz2igb7	user	Salam, wach kayen promo?	2026-04-06 21:40:25.147
cmnnps2op00021xfu0nrybv9s	cmnnps1v900001xfuboz2igb7	assistant	Wa alaykum salam.  Promo nini unataka?	2026-04-06 21:40:26.137
cmnstndol00011wdiaffmq0pf	cmnstndo600001wdic7wtiy79	user	hello, what re all the products available?	2026-04-10 11:27:36.453
cmnstrulc00031wdihq0whofi	cmnstrujs00021wdi0t4o0m5c	user	hello, what re all the products available?	2026-04-10 11:31:04.992
cmnstrvpu00041wdikj32o4sc	cmnstrujs00021wdi0t4o0m5c	assistant	Hello. I'm happy to help you with your query. However, I need a bit more information about the products you're looking for. Are you referring to a specific store, category, or brand? \n\nIf you're looking for general information, I can provide you with a broad range of product categories. Here are some examples:\n\n1. **Electronics**: smartphones, laptops, tablets, smartwatches, TVs, gaming consoles, etc.\n2. **Fashion**: clothing, shoes, accessories, jewelry, watches, etc.\n3. **Home and Kitchen**: furniture, appliances, cookware, dishes, bedding, etc.\n4. **Health and Beauty**: skincare, haircare, makeup, supplements, fitness equipment, etc.\n5. **Sports and Outdoors**: sports equipment, outdoor gear, bicycles, camping gear, etc.\n6. **Toys and Games**: board games, puzzles, action figures, dolls, etc.\n7. **Baby and Kids**: strollers, car seats, baby clothing, toys, nursery furniture, etc.\n8. **Food and Beverages**: groceries, snacks, beverages, coffee, tea, etc.\n9. **Pet Supplies**: pet food, toys, accessories, grooming tools, etc.\n10. **Arts and Crafts**: painting supplies, musical instruments, craft kits, etc.\n\nPlease let me know if you have a specific product or category in mind, and I'll do my best to provide you with more information.	2026-04-10 11:31:06.45
cmnstsmxr00061wdi91o6m2ik	cmnstsmxo00051wdiq1uu4xs4	user	hello, what are all the products available? i know you guys sell groceries stuff, so tell me the current products in the stock	2026-04-10 11:31:41.727
cmnstso6a00071wdivxigrbqj	cmnstsmxo00051wdiq1uu4xs4	assistant	Hello. I'm happy to help you with your query. However, I need to clarify that I'm a large language model, I don't have real-time access to specific store inventory or product lists. But I can give you a general idea of the types of products that are typically found in a grocery store.\n\nGrocery stores usually carry a wide range of products, including:\n\n1. **Fresh produce**: Fruits, vegetables, herbs, and other plant-based items.\n2. **Meat and poultry**: Beef, pork, chicken, fish, seafood, and other types of meat products.\n3. **Dairy and eggs**: Milk, cheese, yogurt, eggs, and other dairy products.\n4. **Bakery and bread**: Freshly baked bread, pastries, cakes, and other baked goods.\n5. **Canned and packaged goods**: Canned vegetables, fruits, meats, and soups, as well as packaged snacks, nuts, and dried fruits.\n6. **Beverages**: Juice, soda, water, coffee, tea, and other types of drinks.\n7. **Pantry items**: Rice, pasta, grains, oils, spices, and other cooking essentials.\n8. **Household essentials**: Cleaning supplies, paper products, and other non-food items.\n9. **Personal care**: Toiletries, cosmetics, and other personal care products.\n10. **Baby and pet products**: Diapers, formula, pet food, and other products for babies and pets.\n\nPlease note that the specific products and brands available may vary depending on the store location and region.\n\nIf you're looking for a specific product or want to check the availability of a particular item, I recommend visiting the store's website or contacting them directly for the most up-to-date information.	2026-04-10 11:31:43.33
cmog1cfw20001ukwjso5dn3py	cmog1cfva0000ukwj2gf8mdsq	user	Hello, what is 7anouty	2026-04-26 17:21:45.074
cmog1chlj0002ukwj9n06xgmh	cmog1cfva0000ukwj2gf8mdsq	assistant	Hello. 7anouty is a smart supermarket platform that uses IoT technology to make shopping easier and more convenient. It includes features like smart carts with touchscreens, a mobile app, and personalized product recommendations. Would you like to know more about how it works?	2026-04-26 17:21:47.287
cmog1ez960003ukwjfa1srpoy	cmog1cfva0000ukwj2gf8mdsq	user	yes please	2026-04-26 17:23:43.482
cmog1f0hx0004ukwjg7z0kbed	cmog1cfva0000ukwj2gf8mdsq	assistant	7anouty combines a smart cart with a touchscreen display, a mobile app, and AI-powered recommendations. The smart cart automatically detects products you place in it, and you can view your shopping list, prices, and promotions on the screen. The mobile app lets you create shopping lists, view promotions, and even pay for your shopping without needing to go to a cashier. The AI system suggests products based on your shopping history and what's in your cart. It's designed to make shopping faster, easier, and more personalized. Is there a specific feature you'd like to know more about?	2026-04-26 17:23:45.093
cmog1lwtn0005ukwj5vd6i4n8	cmog1cfva0000ukwj2gf8mdsq	user	so i can ask if a specific product is available or no right ?	2026-04-26 17:29:06.923
cmog1lxwl0006ukwjtb8kknbs	cmog1cfva0000ukwj2gf8mdsq	assistant	You can ask me about a specific product, and I'll let you know if it's available or not. Keep in mind that I have real-time access to the store's inventory, so I can give you the most up-to-date information. Go ahead and ask about the product you're looking for!	2026-04-26 17:29:08.325
cmog1mlvj0007ukwj8wjkbniv	cmog1cfva0000ukwj2gf8mdsq	user	then give me all the available product categories	2026-04-26 17:29:39.391
cmog1mmly0008ukwjj73ekdwt	cmog1cfva0000ukwj2gf8mdsq	assistant	Here are the available product categories at 7anouty:\n\n* Dairy Products\n* Dry Goods\n* Canned Goods\n* Fresh Produce\n* Beverages\n* Bakery\n* Frozen Foods\n* Meat & Poultry\n* Personal Care\n* Household Items\n\nYou can ask about a specific product within any of these categories, and I'll let you know if it's available!	2026-04-26 17:29:40.342
cmog1nfhb0009ukwjbbyukpz4	cmog1cfva0000ukwj2gf8mdsq	user	so are sardines available ? and in how much kg ?	2026-04-26 17:30:17.759
cmog1ngbt000aukwjyjz5511g	cmog1cfva0000ukwj2gf8mdsq	assistant	Sardines are available at 7anouty. We have Sardines Fraiches, which come in 1kg packaging. The price is 500 DA, and we currently have 100 units in stock. Would you like to know more or add them to your cart?	2026-04-26 17:30:18.857
cmog1nxm2000bukwj8lj2esiz	cmog1cfva0000ukwj2gf8mdsq	user	yup i'd like to add them in my cart	2026-04-26 17:30:41.258
cmog1odc7000cukwjipcpie8g	cmog1cfva0000ukwj2gf8mdsq	assistant	I've added 1kg of Sardines Fraiches to your cart. The total price is 500 DA. Your cart currently contains:\n\n* 1kg Sardines Fraiches (500 DA)\n\nWould you like to continue shopping or proceed to checkout?	2026-04-26 17:31:01.639
\.


--
-- Data for Name: CHAT_SESSION; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CHAT_SESSION" ("idSession", "idUtilisateur", title, "createdAt", "updatedAt") FROM stdin;
cmnno4vwi00001eep44lpgme8	cmmc4i06o0000pkwjy6v97w1y	Salam, wach kayen promo?	2026-04-06 20:54:24.642	2026-04-06 20:54:24.642
cmnno5gj300021eep3g8t2spd	cmmc4i06o0000pkwjy6v97w1y	Salam, wach kayen promo?	2026-04-06 20:54:51.375	2026-04-06 20:54:51.375
cmnno5ibk00041eep7vzg4p0f	cmmc4i06o0000pkwjy6v97w1y	Salam, wach kayen promo?	2026-04-06 20:54:53.696	2026-04-06 20:54:53.696
cmnno5rso00061eepfhince6i	cmmc4i06o0000pkwjy6v97w1y	Salam, wach kayen promo lyoum?	2026-04-06 20:55:05.976	2026-04-06 20:55:05.976
cmnnps1v900001xfuboz2igb7	cmmc4i06o0000pkwjy6v97w1y	Salam, wach kayen promo?	2026-04-06 21:40:25.077	2026-04-06 21:40:26.142
cmnstndo600001wdic7wtiy79	cmmc4i06o0000pkwjy6v97w1y	hello, what re all the products availabl	2026-04-10 11:27:36.438	2026-04-10 11:27:36.438
cmnstrujs00021wdi0t4o0m5c	cmmc4i06o0000pkwjy6v97w1y	hello, what re all the products availabl	2026-04-10 11:31:04.936	2026-04-10 11:31:06.454
cmnstsmxo00051wdiq1uu4xs4	cmmc4i06o0000pkwjy6v97w1y	hello, what are all the products availab	2026-04-10 11:31:41.724	2026-04-10 11:31:43.335
cmog1cfva0000ukwj2gf8mdsq	cmmm6i96q0005zgwjt5qijfu5	Hello, what is 7anouty	2026-04-26 17:21:45.046	2026-04-26 17:31:01.656
\.


--
-- Data for Name: CLIENT; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CLIENT" ("idClient", "idUtilisateur", "vectorEmbeddingsC", allergies, "preferencesAlimentaires", points, solde) FROM stdin;
cmmc4ckm90001i4wjx1h6yqer	cmmc4ckm60000i4wjtyxegiqv	{}	{}	{}	0	0
cmmc4i06r0001pkwj0cuom3oe	cmmc4i06o0000pkwjy6v97w1y	{}	{}	{}	0	0
cmmm6e0be0001zgwjgclkk11l	cmmm6e0b60000zgwjfq223lek	{}	{}	{}	0	0
cmnai7mzd000188wj7juz1vte	cmnai7mza000088wju5z2tvmo	{}	{}	{}	0	0
cmnaoj13300031efy4sj9y2l2	cmnaoj13100021efyytgf896j	{}	{Eau}	{BIO,SANS_GLUTEN}	0	0
cmng4tcmh00011xdrok48ayyw	cmng4tcme00001xdrpug2vo8m	{}	{Eau}	{BIO,SANS_GLUTEN}	0	0
cmmm6i96r0006zgwjus0f9i2g	cmmm6i96q0005zgwjt5qijfu5	{}	{}	{}	0	99865
\.


--
-- Data for Name: CLIENT_CADDIE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CLIENT_CADDIE" ("idClient", "idCaddie") FROM stdin;
cmmm6i96r0006zgwjus0f9i2g	cmoa8ur9f000334wje2isgh8c
\.


--
-- Data for Name: CLIENT_COUPON; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CLIENT_COUPON" ("idCoupon", code, "idClient", "idReward", status, "issuedAt", "expiresAt", "usedAt") FROM stdin;
\.


--
-- Data for Name: CLIENT_LISTACHATS; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CLIENT_LISTACHATS" ("idClient", "idList") FROM stdin;
cmmm6i96r0006zgwjus0f9i2g	cmmw9btkf0001lswjxvl8of4n
\.


--
-- Data for Name: CLIENT_PRODUIT; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CLIENT_PRODUIT" ("idClientProduit", "idClient", "idProduit", note) FROM stdin;
\.


--
-- Data for Name: EMPLOYE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."EMPLOYE" ("idEmploye", "idUtilisateur", "idGerant", poste) FROM stdin;
cmmdjzpwl0001kowjyq1coi2w	cmmdjzpw60000kowj2ki7ffvs	cm7p9z1l600003b6m7u8n2x4q	Responsable de rayon
cmmc4nf390004pkwjmduxrgxm	cmmc4lq3e0002pkwjxm07il66	cm7p9z1l600003b6m7u8n2x4q	Caissier
\.


--
-- Data for Name: FIDELITE_REWARD; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."FIDELITE_REWARD" ("idReward", titre, description, "pointsCost", "discountPercent", "isActive", "validFrom", "validTo", "expiresInDays", "createdAt") FROM stdin;
\.


--
-- Data for Name: GERANT; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."GERANT" ("idGerant", "idUtilisateur") FROM stdin;
cm7p9z1l600003b6m7u8n2x4q	cmmc4i06o0000pkwjy6v97w1y
\.


--
-- Data for Name: LISTACHATS; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."LISTACHATS" ("idList") FROM stdin;
cmmw9btkf0001lswjxvl8of4n
\.


--
-- Data for Name: NOTIFICATION; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."NOTIFICATION" ("idNotif", "idClient", titre, contenu, "dateNotif", "estLue", type) FROM stdin;
cmmttqyje0000cowji87v8exe	cmmm6i96r0006zgwjus0f9i2g	Bienvenue	Merci d???avoir rejoint 7anouty.	2026-03-16	f	Recommendation
\.


--
-- Data for Name: NOTIFICATION_OFFRE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."NOTIFICATION_OFFRE" ("idNotif", "idOffre") FROM stdin;
cmmttqyje0000cowji87v8exe	cmmt9tan20001mowjtfwgu6h5
\.


--
-- Data for Name: OFFRE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."OFFRE" ("idOffre", "dateDebut", "dateFin", "tauxReduction", "prixPromo", "typeOffre") FROM stdin;
cmmt9sx0t0000mowj07ruz5v3	2026-03-20	2026-03-30	15	\N	Promotion
cmmt9tan20001mowjtfwgu6h5	2026-04-01	2026-04-05	20	999	Reduction
\.


--
-- Data for Name: PANIER; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PANIER" ("idPanier", "idClient", "dateCreation", "idCaddie", "poidsTotale") FROM stdin;
cmmm6hfp40003zgwjlssuln3v	cmmm6e0be0001zgwjgclkk11l	2026-03-11	\N	0
cmmm6hgfd0004zgwjkow5curd	cmmm6e0be0001zgwjgclkk11l	2026-03-11	\N	0
cmmm6jgj40007zgwj1s2e9zkn	cmmm6e0be0001zgwjgclkk11l	2026-03-11	\N	0
cmmm6guxp0002zgwjpoj1kiqp	cmmm6e0be0001zgwjgclkk11l	2026-03-11	\N	1500
cmo4as8bf0000r0wj9yjlp926	cmmm6i96r0006zgwjus0f9i2g	2026-04-18	\N	0
cmmm6jnzu0008zgwjrtvafzvt	cmmm6i96r0006zgwjus0f9i2g	2026-03-11	\N	2500
cmoa8w8mq000534wjilmwfuvb	cmmm6i96r0006zgwjus0f9i2g	2026-04-22	cmoa8urxy000434wjtitwr3mj	0
cmoa8x4ux000634wj3riv9xat	cmmm6i96r0006zgwjus0f9i2g	2026-04-22	\N	0
cmo96dv6l0000u0wjz2yh94r9	cmmm6i96r0006zgwjus0f9i2g	2026-04-21	cmn09rb240000v0wj8wxlpr0z	1635
cmoa8y67c000934wj5e9au8vz	cmmm6i96r0006zgwjus0f9i2g	2026-04-22	\N	135
cmoa92uuz000c34wjcvyrl3ch	cmmm6i96r0006zgwjus0f9i2g	2026-04-22	cmoa8ur9f000334wje2isgh8c	135
\.


--
-- Data for Name: POINTS_TRANSACTION; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."POINTS_TRANSACTION" ("idTxn", "idClient", type, points, "balanceAfter", source, "refId", "createdAt") FROM stdin;
\.


--
-- Data for Name: PRODUIT; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PRODUIT" ("idProduit", "nomProduit", "barcodeP", "prixP", "imageP", instock, quantite, poids, "idGerant", rayon, ingredients, "vectorEmbeddingsP", categorie, "labelsAlimentaires", "noteGenerale", evenement) FROM stdin;
cmmkq0wvh0000pkwjb1ql17tz	Sardines Fraiches 1kg	6130010000103	500	https://res.cloudinary.com/dsoyjjbft/image/upload/v1773153846/7anouty/products/f5ldw9eje96vlvbyrc2z.png	t	100	1	cm7p9z1l600003b6m7u8n2x4q	C6	{}	{}	VIANDE	{SANS_GLUTEN}	4.3	NORMAL
cmmi1k9ug0001q4wjw31ldgym	Yaourt Nature Danone 110g	6130010000028	45	https://example.com/yaourt-danone.jpg	t	117	0.11	cm7p9z1l600003b6m7u8n2x4q	C1	{Eau}	{0.22,0.35,0.41}	LAITIER	{SANS_GLUTEN}	4.2	NORMAL
\.


--
-- Data for Name: PRODUIT_OFFRE; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PRODUIT_OFFRE" ("idProduit", "idOffre") FROM stdin;
cmmkq0wvh0000pkwjb1ql17tz	cmmt9tan20001mowjtfwgu6h5
\.


--
-- Data for Name: PRODUIT_PANIER; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PRODUIT_PANIER" ("idProduitPanier", "idProduit", "idPanier", qte, "prixUnitaire") FROM stdin;
cmmm6nrzv0009zgwj2vvss5iy	cmmkq0wvh0000pkwjb1ql17tz	cmmm6guxp0002zgwjpoj1kiqp	3	500
cmo0coo0800001wiklyd5xa89	cmmkq0wvh0000pkwjb1ql17tz	cmmm6jnzu0008zgwjrtvafzvt	5	500
cmo96fhlv0001u0wj11lwss28	cmmkq0wvh0000pkwjb1ql17tz	cmo96dv6l0000u0wjz2yh94r9	3	500
cmoa8ye0t000a34wj446oy14c	cmmi1k9ug0001q4wjw31ldgym	cmo96dv6l0000u0wjz2yh94r9	3	45
cmoa8ylyj000b34wjnww6ebqu	cmmi1k9ug0001q4wjw31ldgym	cmoa8y67c000934wj5e9au8vz	3	45
cmoa948kh000d34wj4irge7qf	cmmi1k9ug0001q4wjw31ldgym	cmoa92uuz000c34wjcvyrl3ch	3	45
\.


--
-- Data for Name: RECOMMANDATION; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."RECOMMANDATION" ("idRec", "idClient", "scoreAffinite", "dateGeneration", "estConsulte", summary) FROM stdin;
cmn8slna70000qowjxfem3tc4	cmmm6i96r0006zgwjus0f9i2g	0.95	2026-03-27	t	Mise ?? jour des recommandations.
\.


--
-- Data for Name: RECOMMANDATION_PRODUIT; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."RECOMMANDATION_PRODUIT" ("idRec", "idProduit") FROM stdin;
\.


--
-- Data for Name: RECU; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."RECU" ("idRecu", "numRecu", "idTransaction", "dateR", "heureR", prix_total) FROM stdin;
cmmpjgsnc0000o4wj8zyohm3v	REC-20260313-1525	TX-20260313-1525	2026-03-13	23:39:32	1500
cmoa9d75400011kwjbcqb91hb	REC-20260422-4791	WALKOUT-20260422161940-cmoa9d74j00001kwjw9zb4n9z	2026-04-22	16:19:40	135
\.


--
-- Data for Name: RECU_PANIER; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."RECU_PANIER" ("idRecu", "idPanier") FROM stdin;
cmmpjgsnc0000o4wj8zyohm3v	cmmm6guxp0002zgwjpoj1kiqp
cmoa9d75400011kwjbcqb91hb	cmoa92uuz000c34wjcvyrl3ch
\.


--
-- Data for Name: UTILISATEUR; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."UTILISATEUR" ("idUtilisateur", nom, prenom, email, "numTelephone", username, password, "createdAt", "updatedAt", role, "emailVerificationExpires", "emailVerificationToken", "emailVerified") FROM stdin;
cmmc4ckm60000i4wjtyxegiqv	testing	test	test@gmail.com		test1	$2b$10$hrzXngT/it9o9Fl7LxTKHea95Ii1EJir0v4bQsxjZvj3MSngbb47q	2026-03-04 14:15:20.667	2026-03-04 14:15:20.667	Client	\N	\N	f
cmmc4i06o0000pkwjy6v97w1y	Nait Mihoub	Imad	imadnait@gmail.com		imadnait	$2b$10$bHFZAHTPKh3oGe.BDpThT.2P7/F8pki6/SX/gtOAT90DbPEBIg.K2	2026-03-04 14:19:34.125	2026-03-04 14:20:48.791	Gerant	\N	\N	t
cmmc4lq3e0002pkwjxm07il66	Doe	John	johnDoe@gmail.com		johndoe	$2b$10$m6mBkCsikxU2.u8fn2/9re6S7S.y4P0EYHNRQbx.lmgZRF2wSopcO	2026-03-04 14:22:27.673	2026-03-04 14:23:46.729	Employe	\N	\N	t
cmmdjzpw60000kowj2ki7ffvs	slavery	slave1	aLoyalSlave@gmail.com		ssLave	$2b$10$OK/Sk7bOyAYATTZsarbjieffUOmn6yq1ynQNyZk5Xx/r8kNI/5Jjq	2026-03-05 14:21:01.006	2026-03-05 14:21:01.006	Employe	\N	\N	t
cmmm6e0b60000zgwjfq223lek	Client2	Client1	casicClient@gmail.com		basic	$2b$10$7rQTP7uTX5IuWgu0lxkuSeOEHGlPkXElaNzIsTC2x031jQSlT08A6	2026-03-11 15:10:08.654	2026-03-11 15:10:08.654	Client	2026-03-12 15:10:08.632	a08eb3cd6565b3212a1df2a49fda261fb04e6c77536c1ad74b0adb1cbdb27822	f
cmnai7mza000088wju5z2tvmo	Doe	John	nigga@gmail.com		nigger	$2b$10$RfmKFCe6cwDJr2w9wgMbq.9bDCciYlQYU1jVFAkNqBkpbnT93EsFq	2026-03-28 15:47:35.06	2026-03-28 15:48:07.701	Client	\N	\N	t
cmnaoj13100021efyytgf896j	Doe	John	philnait2013@gmail.com	0550123456	NiggerE	$2b$10$sIkcW2FZ.N4DGe9UmIBY1uwCerbCpmfQgfkThqLZVcTqxN6I326TC	2026-03-28 18:44:24.243	2026-03-28 18:44:24.243	Client	2026-03-29 18:44:24.242	f5ba9147825853b1b34f627a1e991d017698d14a47c9c1dfd41c7a8a40eda924	f
cmng4tcme00001xdrpug2vo8m	Doe	John	hhhrrrh@gmail.com	0550123456	johnDoe	$2b$10$b13V64VqxFoGl./JS2ji3.KHVT4t2YElnfDasgedF6icvXrpDVh6q	2026-04-01 14:19:10.498	2026-04-22 16:27:00.404	Client	\N	\N	t
cmmm6i96q0005zgwjt5qijfu5	nigga	nigger	naitmihoubimzd@gmail.com		classicClient	$2b$10$m3UxaLbK.rI6NP5C4r5Tk.FsIQK1DYURle.Q1hicV0IDqeJt8tsly	2026-03-11 15:13:26.785	2026-04-22 16:27:04.169	Client	2026-03-12 15:13:26.784	f4dab0efcf1374617c1d96aeb4ba053dc1b228284c6516e38d5783291b81aa40	f
\.


--
-- Data for Name: WEIGHT_READING; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."WEIGHT_READING" ("idWeightReading", "idCaddie", "weightKg", "rawWeight", "isStable", source, "capturedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: _ClientPreferences; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."_ClientPreferences" ("A", "B") FROM stdin;
\.


--
-- Data for Name: _ListAchatsProduits; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."_ListAchatsProduits" ("A", "B") FROM stdin;
cmmw9btkf0001lswjxvl8of4n	cmmkq0wvh0000pkwjb1ql17tz
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
42bf42cb-cefe-403f-8803-9b9cf9d33964	12ea3513d94f8b014de51245fb79f8c9912c953e4b3363674126e62647885456	2026-03-28 14:51:49.332918+00	20260227233554_update_with_enums	\N	\N	2026-03-28 14:51:35.033853+00	1
eb2cc543-82c3-4818-aebc-278a78445920	8464b6451d6253881ea36ded63fb10bd403c281f22a88870dbe784c4a00ada86	\N	001_init	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 001_init\n\nDatabase error code: none\n\nDatabase error:\nerror encoding message to server: string contains embedded null\n\n   0: sql_schema_connector::apply_migration::apply_script\n           with migration_name="001_init"\n             at schema-engine/connectors/sql-schema-connector/src/apply_migration.rs:113\n   1: schema_commands::commands::apply_migrations::Applying migration\n           with migration_name="001_init"\n             at schema-engine/commands/src/commands/apply_migrations.rs:95\n   2: schema_core::state::ApplyMigrations\n             at schema-engine/core/src/state.rs:248	2026-03-28 14:47:54.815645+00	2026-03-28 14:38:02.148555+00	0
8d4fc5e6-f512-4de2-91c9-1b0ac01009e5	b91702c05666182b29efa272ed239f65ecf2fdd57ed32ed0d9cf116224bdfb0f	\N	001_init	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 001_init\n\nDatabase error code: 42601\n\nDatabase error:\nERROR: syntax error at or near "???"\n\nPosition:\n[1m  0[0m\n[1m  1[1;31m ???-- This is an empty migration.[0m\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42601), message: "syntax error at or near \\"\\u{feff}\\"", detail: None, hint: None, position: Some(Original(1)), where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("scan.l"), line: Some(1236), routine: Some("scanner_yyerror") }\n\n   0: sql_schema_connector::apply_migration::apply_script\n           with migration_name="001_init"\n             at schema-engine\\connectors\\sql-schema-connector\\src\\apply_migration.rs:113\n   1: schema_commands::commands::apply_migrations::Applying migration\n           with migration_name="001_init"\n             at schema-engine\\commands\\src\\commands\\apply_migrations.rs:95\n   2: schema_core::state::ApplyMigrations\n             at schema-engine\\core\\src\\state.rs:248	2026-03-28 14:51:11.373369+00	2026-03-28 14:48:08.290025+00	0
c3b46fb1-089f-41c7-b097-4ccad783f361	af7d1e41b64ecd4571de32abc9dd8f21a3a9ec225c457bc1fbe55d629d5b302e	\N	20260227231250_schema_setup	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20260227231250_schema_setup\n\nDatabase error code: 42710\n\nDatabase error:\nERROR: type "RoleUtilisateur" already exists\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42710), message: "type \\"RoleUtilisateur\\" already exists", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("typecmds.c"), line: Some(1177), routine: Some("DefineEnum") }\n\n   0: sql_schema_connector::apply_migration::apply_script\n           with migration_name="20260227231250_schema_setup"\n             at schema-engine\\connectors\\sql-schema-connector\\src\\apply_migration.rs:113\n   1: schema_commands::commands::apply_migrations::Applying migration\n           with migration_name="20260227231250_schema_setup"\n             at schema-engine\\commands\\src\\commands\\apply_migrations.rs:95\n   2: schema_core::state::ApplyMigrations\n             at schema-engine\\core\\src\\state.rs:248	2026-03-28 17:45:20.514351+00	2026-03-28 15:37:16.247737+00	0
9e0c1a47-45b3-4369-b4dc-b33023ab231e	355f42bb137c8bed72000d3b8f85063a234955c245dcc0a1a30f85a3ffecc922	2026-03-28 14:51:19.759928+00	001_init	\N	\N	2026-03-28 14:51:19.018608+00	1
be94681c-0c41-47e5-ad39-0f4f4c886eb5	30cc03289f17921c3bab67ec59f4ec18d48697c7ce6ff77f2c8d206f704d5af3	2026-03-28 14:51:52.58292+00	20260227234856_updated_missing_relations	\N	\N	2026-03-28 14:51:49.701005+00	1
0f026d97-cc69-4018-b07f-1207052108ea	970f54ecf39c1c979c955cd9642550dc34f90d8dd4a5ff1a3cd758fee37b890e	2026-03-28 14:51:21.067153+00	20260226151750_init_test	\N	\N	2026-03-28 14:51:20.125105+00	1
e799209b-4c7b-4d54-81f0-ce18d9279a31	3ca77127ad3e87f72a752350bfe915fb418eac7e3da04b6906ff583863473958	2026-03-28 14:51:23.136062+00	20260226172146_init	\N	\N	2026-03-28 14:51:21.434995+00	1
3a027dda-1cc6-4101-93cc-7f2fdc8184a4	af7d1e41b64ecd4571de32abc9dd8f21a3a9ec225c457bc1fbe55d629d5b302e	2026-03-28 14:51:34.672855+00	20260227231250_schema_setup	\N	\N	2026-03-28 14:51:23.5082+00	1
569037db-ff34-4337-ac66-c738d80700d6	f3dff1e5508e746122640cbb2c0a03aee3b91992442d8f8d27e9780b6c08c562	2026-04-06 19:48:39.849037+00	20260406193530_add_chat_history	\N	\N	2026-04-06 19:48:39.739841+00	1
9f92c69d-db63-4a62-a69a-50c73d022793	dea9ff08186ca1789862a87e47ec1fe38568178a915b3de53b0392e5dc3a4b83	2026-03-28 16:02:29.251477+00	20260328170113_render_fix	\N	\N	2026-03-28 16:02:29.243986+00	1
b92e884d-fb02-4004-aff6-9cb66186c1bb	c817d5ef7e555736796947473126bf490d3ad0778ff79b87b5da5caccb1b7fcb	2026-04-02 18:38:05.858311+00	20260402182524_add_produit_evenement	\N	\N	2026-04-02 18:38:05.839741+00	1
d4948d72-3518-4c35-b050-ef0b8ca5aed4	dea9ff08186ca1789862a87e47ec1fe38568178a915b3de53b0392e5dc3a4b83	2026-03-28 16:09:29.944136+00	20260328170825_render_fix	\N	\N	2026-03-28 16:09:29.932002+00	1
e8c8a2c9-e6a2-4c53-ae6c-7b59aefc9f18	b1369eb3a1395cb798e1af72a4ff5f4e8f5bd1c1f3d2701f175b59ac80e9d41e	2026-03-28 16:40:49.786858+00	20260328173750_render_fix2	\N	\N	2026-03-28 16:40:49.13705+00	1
340142ff-bf9e-403a-9fa5-60fbd2da01c5	8464b6451d6253881ea36ded63fb10bd403c281f22a88870dbe784c4a00ada86	2026-03-27 15:14:44.556602+00	001_init		\N	2026-03-27 15:14:44.556602+00	0
87d4f1ef-5c57-4a4d-9ae2-9331d02a525a	970f54ecf39c1c979c955cd9642550dc34f90d8dd4a5ff1a3cd758fee37b890e	2026-03-28 15:37:16.210016+00	20260226151750_init_test	\N	\N	2026-03-28 15:37:16.161214+00	1
53a963a4-cf96-4f24-ba50-a2ac7884abe3	3ca77127ad3e87f72a752350bfe915fb418eac7e3da04b6906ff583863473958	2026-03-28 15:37:16.24445+00	20260226172146_init	\N	\N	2026-03-28 15:37:16.212925+00	1
581d6741-ca8b-4737-97f2-072686e4da79	5770e4355697727d306254c2dd946a80e2b5c1a3b0a64af9cc2f07ba3b0d393f	2026-04-03 14:48:45.231054+00	20260403143836_reward_percent_only	\N	\N	2026-04-03 14:48:45.045011+00	1
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.orders (id_order, id_client, id_panier, montant, statut, chargily_checkout_id, chargily_checkout_url, chargily_payment_id, paid_at, created_at, updated_at) FROM stdin;
cmo96fkzt0002u0wj5vff62hq	cmmm6i96r0006zgwjus0f9i2g	cmo96dv6l0000u0wjz2yh94r9	1500	PAYE	\N	\N	\N	\N	2026-04-21 22:09:46.505	2026-04-21 22:09:46.505
cmoa9d74j00001kwjw9zb4n9z	cmmm6i96r0006zgwjus0f9i2g	cmoa92uuz000c34wjcvyrl3ch	135	PAYE	\N	\N	\N	2026-04-22 16:19:40.259	2026-04-22 16:19:40.243	2026-04-22 16:19:40.261
\.


--
-- Name: CADDIE CADDIE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CADDIE"
    ADD CONSTRAINT "CADDIE_pkey" PRIMARY KEY ("idCaddie");


--
-- Name: CHAT_MESSAGE CHAT_MESSAGE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CHAT_MESSAGE"
    ADD CONSTRAINT "CHAT_MESSAGE_pkey" PRIMARY KEY ("idMessage");


--
-- Name: CHAT_SESSION CHAT_SESSION_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CHAT_SESSION"
    ADD CONSTRAINT "CHAT_SESSION_pkey" PRIMARY KEY ("idSession");


--
-- Name: CLIENT_CADDIE CLIENT_CADDIE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_CADDIE"
    ADD CONSTRAINT "CLIENT_CADDIE_pkey" PRIMARY KEY ("idClient", "idCaddie");


--
-- Name: CLIENT_COUPON CLIENT_COUPON_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_COUPON"
    ADD CONSTRAINT "CLIENT_COUPON_pkey" PRIMARY KEY ("idCoupon");


--
-- Name: CLIENT_LISTACHATS CLIENT_LISTACHATS_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_LISTACHATS"
    ADD CONSTRAINT "CLIENT_LISTACHATS_pkey" PRIMARY KEY ("idClient", "idList");


--
-- Name: CLIENT_PRODUIT CLIENT_PRODUIT_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_PRODUIT"
    ADD CONSTRAINT "CLIENT_PRODUIT_pkey" PRIMARY KEY ("idClientProduit");


--
-- Name: CLIENT CLIENT_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT"
    ADD CONSTRAINT "CLIENT_pkey" PRIMARY KEY ("idClient");


--
-- Name: EMPLOYE EMPLOYE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."EMPLOYE"
    ADD CONSTRAINT "EMPLOYE_pkey" PRIMARY KEY ("idEmploye");


--
-- Name: FIDELITE_REWARD FIDELITE_REWARD_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."FIDELITE_REWARD"
    ADD CONSTRAINT "FIDELITE_REWARD_pkey" PRIMARY KEY ("idReward");


--
-- Name: GERANT GERANT_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."GERANT"
    ADD CONSTRAINT "GERANT_pkey" PRIMARY KEY ("idGerant");


--
-- Name: LISTACHATS LISTACHATS_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LISTACHATS"
    ADD CONSTRAINT "LISTACHATS_pkey" PRIMARY KEY ("idList");


--
-- Name: NOTIFICATION_OFFRE NOTIFICATION_OFFRE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."NOTIFICATION_OFFRE"
    ADD CONSTRAINT "NOTIFICATION_OFFRE_pkey" PRIMARY KEY ("idNotif", "idOffre");


--
-- Name: NOTIFICATION NOTIFICATION_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."NOTIFICATION"
    ADD CONSTRAINT "NOTIFICATION_pkey" PRIMARY KEY ("idNotif");


--
-- Name: OFFRE OFFRE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."OFFRE"
    ADD CONSTRAINT "OFFRE_pkey" PRIMARY KEY ("idOffre");


--
-- Name: PANIER PANIER_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PANIER"
    ADD CONSTRAINT "PANIER_pkey" PRIMARY KEY ("idPanier");


--
-- Name: POINTS_TRANSACTION POINTS_TRANSACTION_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."POINTS_TRANSACTION"
    ADD CONSTRAINT "POINTS_TRANSACTION_pkey" PRIMARY KEY ("idTxn");


--
-- Name: PRODUIT_OFFRE PRODUIT_OFFRE_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT_OFFRE"
    ADD CONSTRAINT "PRODUIT_OFFRE_pkey" PRIMARY KEY ("idProduit", "idOffre");


--
-- Name: PRODUIT_PANIER PRODUIT_PANIER_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT_PANIER"
    ADD CONSTRAINT "PRODUIT_PANIER_pkey" PRIMARY KEY ("idProduitPanier");


--
-- Name: PRODUIT PRODUIT_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT"
    ADD CONSTRAINT "PRODUIT_pkey" PRIMARY KEY ("idProduit");


--
-- Name: RECOMMANDATION_PRODUIT RECOMMANDATION_PRODUIT_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECOMMANDATION_PRODUIT"
    ADD CONSTRAINT "RECOMMANDATION_PRODUIT_pkey" PRIMARY KEY ("idRec", "idProduit");


--
-- Name: RECOMMANDATION RECOMMANDATION_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECOMMANDATION"
    ADD CONSTRAINT "RECOMMANDATION_pkey" PRIMARY KEY ("idRec");


--
-- Name: RECU_PANIER RECU_PANIER_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECU_PANIER"
    ADD CONSTRAINT "RECU_PANIER_pkey" PRIMARY KEY ("idRecu", "idPanier");


--
-- Name: RECU RECU_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECU"
    ADD CONSTRAINT "RECU_pkey" PRIMARY KEY ("idRecu");


--
-- Name: UTILISATEUR UTILISATEUR_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."UTILISATEUR"
    ADD CONSTRAINT "UTILISATEUR_pkey" PRIMARY KEY ("idUtilisateur");


--
-- Name: WEIGHT_READING WEIGHT_READING_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."WEIGHT_READING"
    ADD CONSTRAINT "WEIGHT_READING_pkey" PRIMARY KEY ("idWeightReading");


--
-- Name: _ClientPreferences _ClientPreferences_AB_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."_ClientPreferences"
    ADD CONSTRAINT "_ClientPreferences_AB_pkey" PRIMARY KEY ("A", "B");


--
-- Name: _ListAchatsProduits _ListAchatsProduits_AB_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."_ListAchatsProduits"
    ADD CONSTRAINT "_ListAchatsProduits_AB_pkey" PRIMARY KEY ("A", "B");


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id_order);


--
-- Name: CHAT_MESSAGE_idSession_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CHAT_MESSAGE_idSession_createdAt_idx" ON public."CHAT_MESSAGE" USING btree ("idSession", "createdAt");


--
-- Name: CLIENT_COUPON_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "CLIENT_COUPON_code_key" ON public."CLIENT_COUPON" USING btree (code);


--
-- Name: CLIENT_LISTACHATS_idList_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "CLIENT_LISTACHATS_idList_key" ON public."CLIENT_LISTACHATS" USING btree ("idList");


--
-- Name: CLIENT_PRODUIT_idClient_idProduit_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "CLIENT_PRODUIT_idClient_idProduit_key" ON public."CLIENT_PRODUIT" USING btree ("idClient", "idProduit");


--
-- Name: CLIENT_idUtilisateur_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "CLIENT_idUtilisateur_key" ON public."CLIENT" USING btree ("idUtilisateur");


--
-- Name: EMPLOYE_idUtilisateur_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "EMPLOYE_idUtilisateur_key" ON public."EMPLOYE" USING btree ("idUtilisateur");


--
-- Name: GERANT_idUtilisateur_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "GERANT_idUtilisateur_key" ON public."GERANT" USING btree ("idUtilisateur");


--
-- Name: NOTIFICATION_OFFRE_idNotif_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "NOTIFICATION_OFFRE_idNotif_key" ON public."NOTIFICATION_OFFRE" USING btree ("idNotif");


--
-- Name: PANIER_idCaddie_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PANIER_idCaddie_key" ON public."PANIER" USING btree ("idCaddie");


--
-- Name: PRODUIT_PANIER_idProduit_idPanier_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PRODUIT_PANIER_idProduit_idPanier_key" ON public."PRODUIT_PANIER" USING btree ("idProduit", "idPanier");


--
-- Name: PRODUIT_barcodeP_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PRODUIT_barcodeP_key" ON public."PRODUIT" USING btree ("barcodeP");


--
-- Name: RECU_PANIER_idPanier_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "RECU_PANIER_idPanier_key" ON public."RECU_PANIER" USING btree ("idPanier");


--
-- Name: RECU_numRecu_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "RECU_numRecu_key" ON public."RECU" USING btree ("numRecu");


--
-- Name: UTILISATEUR_emailVerificationToken_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "UTILISATEUR_emailVerificationToken_key" ON public."UTILISATEUR" USING btree ("emailVerificationToken");


--
-- Name: UTILISATEUR_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "UTILISATEUR_email_key" ON public."UTILISATEUR" USING btree (email);


--
-- Name: UTILISATEUR_username_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "UTILISATEUR_username_key" ON public."UTILISATEUR" USING btree (username);


--
-- Name: WEIGHT_READING_idCaddie_capturedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "WEIGHT_READING_idCaddie_capturedAt_idx" ON public."WEIGHT_READING" USING btree ("idCaddie", "capturedAt");


--
-- Name: _ClientPreferences_B_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "_ClientPreferences_B_index" ON public."_ClientPreferences" USING btree ("B");


--
-- Name: _ListAchatsProduits_B_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "_ListAchatsProduits_B_index" ON public."_ListAchatsProduits" USING btree ("B");


--
-- Name: orders_chargily_checkout_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX orders_chargily_checkout_id_key ON public.orders USING btree (chargily_checkout_id);


--
-- Name: orders_chargily_payment_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX orders_chargily_payment_id_key ON public.orders USING btree (chargily_payment_id);


--
-- Name: orders_id_panier_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX orders_id_panier_key ON public.orders USING btree (id_panier);


--
-- Name: CHAT_MESSAGE CHAT_MESSAGE_idSession_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CHAT_MESSAGE"
    ADD CONSTRAINT "CHAT_MESSAGE_idSession_fkey" FOREIGN KEY ("idSession") REFERENCES public."CHAT_SESSION"("idSession") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CHAT_SESSION CHAT_SESSION_idUtilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CHAT_SESSION"
    ADD CONSTRAINT "CHAT_SESSION_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES public."UTILISATEUR"("idUtilisateur") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_CADDIE CLIENT_CADDIE_idCaddie_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_CADDIE"
    ADD CONSTRAINT "CLIENT_CADDIE_idCaddie_fkey" FOREIGN KEY ("idCaddie") REFERENCES public."CADDIE"("idCaddie") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_CADDIE CLIENT_CADDIE_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_CADDIE"
    ADD CONSTRAINT "CLIENT_CADDIE_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_COUPON CLIENT_COUPON_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_COUPON"
    ADD CONSTRAINT "CLIENT_COUPON_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_COUPON CLIENT_COUPON_idReward_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_COUPON"
    ADD CONSTRAINT "CLIENT_COUPON_idReward_fkey" FOREIGN KEY ("idReward") REFERENCES public."FIDELITE_REWARD"("idReward") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_LISTACHATS CLIENT_LISTACHATS_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_LISTACHATS"
    ADD CONSTRAINT "CLIENT_LISTACHATS_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_LISTACHATS CLIENT_LISTACHATS_idList_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_LISTACHATS"
    ADD CONSTRAINT "CLIENT_LISTACHATS_idList_fkey" FOREIGN KEY ("idList") REFERENCES public."LISTACHATS"("idList") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_PRODUIT CLIENT_PRODUIT_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_PRODUIT"
    ADD CONSTRAINT "CLIENT_PRODUIT_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT_PRODUIT CLIENT_PRODUIT_idProduit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT_PRODUIT"
    ADD CONSTRAINT "CLIENT_PRODUIT_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES public."PRODUIT"("idProduit") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CLIENT CLIENT_idUtilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CLIENT"
    ADD CONSTRAINT "CLIENT_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES public."UTILISATEUR"("idUtilisateur") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: EMPLOYE EMPLOYE_idGerant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."EMPLOYE"
    ADD CONSTRAINT "EMPLOYE_idGerant_fkey" FOREIGN KEY ("idGerant") REFERENCES public."GERANT"("idGerant") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: EMPLOYE EMPLOYE_idUtilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."EMPLOYE"
    ADD CONSTRAINT "EMPLOYE_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES public."UTILISATEUR"("idUtilisateur") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: GERANT GERANT_idUtilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."GERANT"
    ADD CONSTRAINT "GERANT_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES public."UTILISATEUR"("idUtilisateur") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: NOTIFICATION_OFFRE NOTIFICATION_OFFRE_idNotif_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."NOTIFICATION_OFFRE"
    ADD CONSTRAINT "NOTIFICATION_OFFRE_idNotif_fkey" FOREIGN KEY ("idNotif") REFERENCES public."NOTIFICATION"("idNotif") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: NOTIFICATION_OFFRE NOTIFICATION_OFFRE_idOffre_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."NOTIFICATION_OFFRE"
    ADD CONSTRAINT "NOTIFICATION_OFFRE_idOffre_fkey" FOREIGN KEY ("idOffre") REFERENCES public."OFFRE"("idOffre") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: NOTIFICATION NOTIFICATION_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."NOTIFICATION"
    ADD CONSTRAINT "NOTIFICATION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PANIER PANIER_idCaddie_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PANIER"
    ADD CONSTRAINT "PANIER_idCaddie_fkey" FOREIGN KEY ("idCaddie") REFERENCES public."CADDIE"("idCaddie") ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: PANIER PANIER_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PANIER"
    ADD CONSTRAINT "PANIER_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: POINTS_TRANSACTION POINTS_TRANSACTION_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."POINTS_TRANSACTION"
    ADD CONSTRAINT "POINTS_TRANSACTION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PRODUIT_OFFRE PRODUIT_OFFRE_idOffre_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT_OFFRE"
    ADD CONSTRAINT "PRODUIT_OFFRE_idOffre_fkey" FOREIGN KEY ("idOffre") REFERENCES public."OFFRE"("idOffre") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PRODUIT_OFFRE PRODUIT_OFFRE_idProduit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT_OFFRE"
    ADD CONSTRAINT "PRODUIT_OFFRE_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES public."PRODUIT"("idProduit") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PRODUIT_PANIER PRODUIT_PANIER_idPanier_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT_PANIER"
    ADD CONSTRAINT "PRODUIT_PANIER_idPanier_fkey" FOREIGN KEY ("idPanier") REFERENCES public."PANIER"("idPanier") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PRODUIT_PANIER PRODUIT_PANIER_idProduit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT_PANIER"
    ADD CONSTRAINT "PRODUIT_PANIER_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES public."PRODUIT"("idProduit") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PRODUIT PRODUIT_idGerant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PRODUIT"
    ADD CONSTRAINT "PRODUIT_idGerant_fkey" FOREIGN KEY ("idGerant") REFERENCES public."GERANT"("idGerant") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RECOMMANDATION_PRODUIT RECOMMANDATION_PRODUIT_idProduit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECOMMANDATION_PRODUIT"
    ADD CONSTRAINT "RECOMMANDATION_PRODUIT_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES public."PRODUIT"("idProduit") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RECOMMANDATION_PRODUIT RECOMMANDATION_PRODUIT_idRec_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECOMMANDATION_PRODUIT"
    ADD CONSTRAINT "RECOMMANDATION_PRODUIT_idRec_fkey" FOREIGN KEY ("idRec") REFERENCES public."RECOMMANDATION"("idRec") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RECOMMANDATION RECOMMANDATION_idClient_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECOMMANDATION"
    ADD CONSTRAINT "RECOMMANDATION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RECU_PANIER RECU_PANIER_idPanier_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECU_PANIER"
    ADD CONSTRAINT "RECU_PANIER_idPanier_fkey" FOREIGN KEY ("idPanier") REFERENCES public."PANIER"("idPanier") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RECU_PANIER RECU_PANIER_idRecu_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RECU_PANIER"
    ADD CONSTRAINT "RECU_PANIER_idRecu_fkey" FOREIGN KEY ("idRecu") REFERENCES public."RECU"("idRecu") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: WEIGHT_READING WEIGHT_READING_idCaddie_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."WEIGHT_READING"
    ADD CONSTRAINT "WEIGHT_READING_idCaddie_fkey" FOREIGN KEY ("idCaddie") REFERENCES public."CADDIE"("idCaddie") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _ClientPreferences _ClientPreferences_A_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."_ClientPreferences"
    ADD CONSTRAINT "_ClientPreferences_A_fkey" FOREIGN KEY ("A") REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _ClientPreferences _ClientPreferences_B_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."_ClientPreferences"
    ADD CONSTRAINT "_ClientPreferences_B_fkey" FOREIGN KEY ("B") REFERENCES public."PRODUIT"("idProduit") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _ListAchatsProduits _ListAchatsProduits_A_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."_ListAchatsProduits"
    ADD CONSTRAINT "_ListAchatsProduits_A_fkey" FOREIGN KEY ("A") REFERENCES public."LISTACHATS"("idList") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _ListAchatsProduits _ListAchatsProduits_B_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."_ListAchatsProduits"
    ADD CONSTRAINT "_ListAchatsProduits_B_fkey" FOREIGN KEY ("B") REFERENCES public."PRODUIT"("idProduit") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: orders orders_id_client_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_id_client_fkey FOREIGN KEY (id_client) REFERENCES public."CLIENT"("idClient") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: orders orders_id_panier_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_id_panier_fkey FOREIGN KEY (id_panier) REFERENCES public."PANIER"("idPanier") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

