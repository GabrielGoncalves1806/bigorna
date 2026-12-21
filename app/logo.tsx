/** O robô ferreiro foi modelado na própria Bigorna (docs/logo.spec.json). As letras são desenhadas em traço: não dependem de fonte. */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="Bigorna">
      {/* imagem pequena e já no tamanho certo: não precisa do otimizador */}
      <img src="/marca/robo-160.webp" alt="" />
      <svg viewBox="37.400 3.400 123.200 17.200" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="3.200">
          <path d="M39 5H49.500L52 7.500V9.500L49.500 12L52 14.500V16.500L49.500 19H39ZM39 12H49.500" />
          <path d="M59 3.400V20.600" />
          <path d="M79 8.700V7.500L76.500 5H68.500L66 7.500V16.500L68.500 19H79V12.500H73" />
          <path d="M88.500 5H96.500L99 7.500V16.500L96.500 19H88.500L86 16.500V7.500Z" />
          <path d="M106 20.600V5H116.500L119 7.500V11L116.500 13.500H106" />
          <path d="M126 3.400V20.600M139 3.400V20.600" />
          <path d="M146 20.600V9.500L150.500 5H154.500L159 9.500V20.600M146 14.500H159" />
        </g>
        <path fill="currentColor" d="M110.800 13.500H115.100L120.600 20.600H116.300ZM124.400 3.400H128.600L140.600 20.600H136.400Z" />
      </svg>
    </span>
  );
}
