---
nome: Máquina
para: máquina, veículo, robô, eletrônico, peça técnica
usa: moldura, afunilada, vidro, varredura, decalque
---

## Peças

### engrenagem | roda dentada
- "engrenagem": [raio, espessura], eixo no Y local; "dentes" (12), "dente" (altura do dente), "furo" (raio).

### extrusao | retângulo ou círculo puxado de uma face, em qualquer direção
- "extrusao": forma plana puxada. "plano":{"origem":[x,y,z] (centro da forma, a partir do "pos"),"normal":[nx,ny,nz] (direção da puxada),"u":[ux,uy,uz] (eixo horizontal, perpendicular à normal)}, "forma":{"tipo":"retangulo","w":m,"h":m} ou {"tipo":"circulo","r":m}, "altura": m puxados. Pino saindo de uma face.

### grade | ripas horizontais
- "grade": [largura, altura, profundidade, n_ripas] (ripas horizontais)

### tela | monitor aceso
- "tela": [largura, altura, espessura] (emissiva)

### led | luzinha redonda
- "led": [raio] (eixo Z, virado pra +Z)
