# descripcion del projecto:
## nombre:exscrow-p2p


## APP-WEB:
**Arquitectura:**
Tres aplicaciones
1- admin-creator-token: aqui el administrador mint o crea los 4 tokens, tambien acepta las solicitudes de los otroa usuarios para obtener los tokens TSDT y TEUR.
2- STabletoken-submit: Aqui los usuarios solicitan tokens TSDT y TEUR al administrador, hay una display donde el ususario verifica si esta pendiente la solicitud o ya esta aceptada. ("si se requiere otro contrato en la aplicacion .sol y .ts para implementar esto, dejamelo saber!!"). Tambien aqui los ususarios obtienen los tokens FUSD Y FEUR mediante la compra de la pasarela de strype de prueba. 
3- Dashbord-operation-App: aqui ocurre el intercambio de las operaciones entre los usuarios y el contrato.
- Div: se encuentra la lista de los token minteados o creados y la cantidad de los mismos.
- Div: Create Operation, donde un usuario crea las operaciones entre los cuatro tipos de tokens, mediante un formulario de react basico.
- Div: donde se lista la operaciones, se visualizan si estan activas o cerradas. un boton  de "Complete" si no esta conectada la billetera del creador de la operacion; y un boton "Cancel" si esta conectada la billetera del creador de la operacion.
-otro div : Balance Display, donde se despliega los ususarios con tokens disponibles y se verifica la lista de la operaciones de los mismo compra con (+) y ventas con (-)
- Importante el hook de la libreria ethers donde se conecta con la billetera metamask para mantener siempre el estado actualizado, esto se implementa en todas las aplicaciones. en todos los div y app se debe visualizar quien esta conectado con la direccion del wallet y nombre del mismo, cada app debe tener un puerto de salidad 6001, 6002, 6003.

**Tecnologías:**
- Next.js 15 con App Router
- TypeScript
- ethers.js v6
- mipd para detección multi-wallet EIP-1193
- TailwindCSS
- @stripe/stripe-js (preparado)

**Funcionalidades:**
- Sistema de conexión multi-wallet (MetaMask, Coinbase, etc.)
- Detección automática de wallets disponibles
- Auto-reconexión de wallet
- Dashboard principal con navegación
- Hooks reutilizables (`useWallet`, `useContract`)
- Sistema centralizado de ABIs

**estructura:**
APP-web-exscrow-p2p/
├── src/
│   ├── app/
│   │   ├── layout.tsx (con header y wallet connect)
│   │   ├── page.tsx (dashboard)
│   ├── components/
│   │   |── AddToken.tsx
|   |   |── BallanceDisplay.tsx
|   |   |── ConnectButton.tsx
|   |   |── CreateOperation.tsx
|   |   |── OperationList.tsx
│   ├── hooks/
│   │   ├── useWallet.ts
│   │   └── useContract.ts
│   └── lib/
│       └── Ethereum.tsx
│       └── contracts/
│           ├── contracts.ts
│           ├── abis/*.json
│           └── addresses.ts
└── .env.local (auto-generado por deploy-all.sh)

**Deploy-all.sh**
Script par hacer el deploy de los contratos solo una vez en la red anvil de foundry, se debe mantener en memoria el estado de los contratos, porque el mismo reinicia la red anvil, tambien se reinicia el servidor, pero se verifica que el estado de los contratos se mantenga, ya que el deploy de los contratos en teoria se raliza una sola vez y no es revercible

nota: esta advertencia debe ir clara como un mensaje siempre en la app: "los contratos se raliza una sola vez y no son revercible"

**components-forntend**

- AddTokens.tsx
- BallanceDisplay.tsx
- ConnectButton.tsx
- CreateOperation.tsx
- OperationList.tsx

**Importante**

- Implementar hook para pasarela de pago en stripe.
- Organizar el projecto con las librerial personalizadas si se mencionanaen este domcumento de lo contrario implementar librerias mediante Context 7 protocolo.
- Organizar estuctura de proyecto de la mejor forma, buscar en internet, tanto para el backend como para el frontend.
- La cuenta administrador puede mintear o crear tokens de forma indefinida con un limite de 5 veces.

**pagina principla**

Cuando la wallet no este conectada debe salir solamente la cabecera con el boton "wallet Connect" con el nombre de la app exscrow-p2p. y en el centro un mensaje de bienvenida de y una pequena descripcion de las funcionalidades de la app.
Luego de conectar la wallet aparece la estructura de componenetes llamada "Create Operation"

**Ethereum.tsx**

Es el que crea el contexto donde se guarda el estado global de la app formado por una estructura:
Interface EthereumContextType
- provide: Ethers.BrowserProvide | null
- signer: Ethers.Signer | null
- account: string | null
- isConnected: booleam
- connected: () => Promise<void>
- disconect: () => void
y con todas las funcionalidades para conectarce con metamask

**contratos**

Desarollados con Solidity una app de Foundry en el directorio SC se encuentra los dos contratos:

* MockERC20.sol: contrato para crear los tokens y mintear 1000000 * 10 ** decimals con el contructor y la funcion de mint (to, Amount).
* Escrow.sol: Contrat is Ownable, ReentrancyGard( funcionalidad de openzepelin) "incorporar openzepelin en las librerias".
Struct operation
- uint256 id; ->contador
- Address user1; ->quien propone operacion
- Addrers TUSDT; ->Solo el administrador 
- Addrers TUSDC; ->Solo el administrador 
- Addrers FUSD; ->Se adquiere comprando con strype 
- Addrers FEUR; ->Se adquiere comprando con strype 
- Uint256 Amount TUSDT;
- Uint256 Amount TUSDC;
- Uint256 Amount FUSD;
- Uint256 Amount FUSD;
- Bool isActive;
- Uint256 closedAt;
Con 2 eventos: operationComplete, operationCancel.
Mas todas las funcionalidades necesarias para un escrow contract.


**ABI**

- el contracts.ts tiene los abi de  ESCROW_ABI, ERC20_ABI mas la direccion del contrato la cual se crea con el diploy-all.sh y se debe mantener siempre, cuando el deploy-all.sh se ejecute de nuevo solo para reiniciar anvil, backend y frontend pero el contrato original se debe mantener.