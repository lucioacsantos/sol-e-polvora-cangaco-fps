# Sol e Pólvora — Capítulo I: A Resistência em Mossoró (1927)

Protótipo jogável híbrido de **Estratégia por Turnos** (Mapa do Sertão Potiguar em estilo xilogravura/cordel) + **FPS Tradicional 3D Estilizado** (`Three.js + TypeScript + Vite`) com empacotamento **Android via Capacitor** e compilação automatizada de `.apk` via **GitHub Actions**.

## Destaques do Protótipo
- **Base Histórica (13 de Junho de 1927):** Marcha do bando de Lampião (Sabino Gomes, Massilon Leite, Jararaca, Colchete) da fronteira CE/RN até Mossoró.
- **Cenário Expandido de Mossoró com 6 Construções Entráveis:**
  - *Armazém da Estação Ferroviária* e *Casa da Linha Férrea* (junto aos trilhos)
  - *Correios e Telégrafos* (com telégrafo sabotável) e *Bodega do Centro*
  - *Capela de São Vicente de Paulo (1919)* (nave entrável, fundo redondo, curativos e torre frontal do atirador)
  - *Casa de Rodolfo Fernandes (Palácio da Resistência)* (alpendre e sala de mapas das trincheiras)
- **4 Objetivos Intermediários no FPS** com marcador 3D (`◆`) e distância em tempo real.
- **Controles Multiplataforma:**
  - **PC:** `WASD`, Mouse (`Clique Esq.` atirar, `Clique Dir.` mira metálica), `C`/`Ctrl` agachar, `Q`/`E` inclinar, `R` recarregar, `F` interagir, `1–4` armas, `F1–F4` ordens ao bando, `G` retirada tática.
  - **Android Touch:** Joystick virtual esquerdo, mira por arrasto à direita e botões táteis em paisagem (*landscape*).
  - **Controle Xbox Bluetooth (Android & PC):** Analógicos, `RT` atirar, `LT` mira metálica + *Aim Assist*, `LB`/`RB` inclinar, `A` pular, `B` agachar, `X` recarregar/interagir, `Y` trocar arma, `D-Pad` ordens ao bando, `Menu` pausar e `View` retirar-se.

## Desenvolvimento Local

```bash
npm install
npm run dev
```

Para compilar o bundle e sincronizar com o projeto Capacitor Android:

```bash
npm run android:sync
```

## Gerar e Baixar o APK Automaticamente (GitHub Actions)

O workflow [.github/workflows/build-android-apk.yml](.github/workflows/build-android-apk.yml) compila o APK Android automaticamente na nuvem (Java 21 + Android SDK 37 + Capacitor):

1. Envie o repositório para o GitHub na branch `main` (ou clique em **Actions → Build Android APK (Capacitor) → Run workflow**).
2. Ao finalizar o job, baixe o arquivo **`sol-e-polvora-android-apk`** na seção **Artifacts** da execução.
3. Transfira o `sol-e-polvora-mossoro-1927-debug.apk` para o celular Android, permita a instalação de fontes desconhecidas e instale.
4. *(Opcional)* Ao criar uma tag de versão (`git tag v0.1.0 && git push origin v0.1.0`), o workflow também publica o APK automaticamente na aba **Releases** do GitHub.
