/** Letras e símbolo desenhados à mão, com os cantos cortados: não dependem de fonte. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 164 24" role="img" aria-label="Bigorna">
      <path className="logo-simbolo" d="M10 4H28V9L23 13H20V15L25 18V21H6V18L11 15V13ZM8 4V10.400L1 6V4Z" />
      <g className="logo-letras">
        <path d="M39 5H49.500L52 7.500V9.500L49.500 12H39M49.500 12L52 14.500V16.500L49.500 19H39V5" />
        <path d="M59 5V19" />
        <path d="M79 8V7.500L76.500 5H68.500L66 7.500V16.500L68.500 19H79V12.500H73" />
        <path d="M88.500 5H96.500L99 7.500V16.500L96.500 19H88.500L86 16.500V7.500Z" />
        <path d="M106 20.300V5H116.500L119 7.500V11L116.500 13.500H106M113 13.500L119 19.800" />
        <path d="M126 20.300V5.500L139 18.500V3.700" />
        <path d="M146 20.300V9.500L150.500 5H154.500L159 9.500V20.300M146 14.500H159" />
      </g>
    </svg>
  );
}
