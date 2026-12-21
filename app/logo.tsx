/** Dois blocos empilhados que formam um B, e as letras com os mesmos cantos cortados. Tudo em traço: não depende de fonte. */
export function Logo() {
  return (
    <svg className="logo" viewBox="3 1 150 22" role="img" aria-label="Bigorna">
      <path className="logo-simbolo" d="M3 2H16L20 6V9L17.500 11.250H3ZM3 12.750H18L22 16.500V18.500L18 22H3Z" />
      <g className="logo-letras" transform="translate(-8 0)">
        <path d="M39 5H49.500L52 7.500V9.500L49.500 12L52 14.500V16.500L49.500 19H39ZM39 12H49.500" />
        <path d="M59 5V19" />
        <path d="M79 8.700V7.500L76.500 5H68.500L66 7.500V16.500L68.500 19H79V12.500H73" />
        <path d="M88.500 5H96.500L99 7.500V16.500L96.500 19H88.500L86 16.500V7.500Z" />
        <path d="M106 20.300V5H116.500L119 7.500V11L116.500 13.500H106M113 13.500L119 19.800" />
        <path d="M126 20.300V5.500L139 18.500V3.700" />
        <path d="M146 20.300V9.500L150.500 5H154.500L159 9.500V20.300M146 14.500H159" />
      </g>
    </svg>
  );
}
