function CrystalStar({ metal, glass, light, tone }) {
  return <>
    <path d="M20 170C51 131 176 62 223 66M17 178c36-36 157-102 209-111M26 182c44-37 144-90 184-98" fill="none" stroke={tone} opacity=".27" />
    <ellipse cx="120" cy="119" rx="100" ry="53" transform="rotate(-18 120 119)" fill="none" stroke={metal} strokeWidth="3" />
    <ellipse cx="120" cy="119" rx="93" ry="47" transform="rotate(-18 120 119)" fill="none" stroke={light} strokeOpacity=".48" />
    <path d="m120 35 21 56 58 2-45 35 14 57-48-33-48 33 14-57-45-35 58-2Z" fill={glass} stroke={light} strokeWidth="1.8" />
    <path d="m120 35 2 83 19-27Zm79 58-77 25 32 10Zm-31 92-46-67-2 34Zm-96 0 50-67-36 10Zm-31-92 81 25-23-27Z" fill={tone} fillOpacity=".43" />
    <path d="m120 37 2 81-81-25m81 25 77-25m-77 25-2 34m2-34-50 67" fill="none" stroke={light} strokeOpacity=".76" />
    <path d="m120 100 2 16 13 3-13 3-2 14-2-14-13-3 13-3Z" fill={light} />
    <path d="m46 141 2.5 4.5-2.5 4.5-2.5-4.5Zm152-36 2.4 4.5-2.4 4.5-2.4-4.5ZM172 60l2 3.5-2 3.5-2-3.5Z" fill={light} />
  </>
}

function SilverMoon({ metal, glass, light, tone, mist }) {
  return <>
    <ellipse cx="117" cy="123" rx="94" ry="79" fill="none" stroke={tone} strokeOpacity=".27" strokeDasharray="2 7" />
    <path d="M145 35A74 74 0 1 0 183 157 64 64 0 0 1 145 35Z" fill={metal} stroke={light} strokeWidth="2" />
    <path d="M120 48a67 67 0 0 0-32 111 67 67 0 0 0 82 14 78 78 0 0 1-66-14C67 129 78 74 120 48Z" fill={light} opacity=".35" />
    <path d="m76 106 13-9 7 2m-23 18 6-3m6 18 9 6m12 18 9 4 11-1m-35-37 10 2m8 17 13 2" fill="none" stroke="#141627" strokeWidth="2" opacity=".6" />
    <path d="M0 167c32 14 47-20 75-12 24 7 30 22 63 11 33-11 53-19 102-1v46H0Z" fill={glass} />
    <path d="M0 178c41 10 54-15 82-10 27 4 45 20 77 4 31-15 52-8 81 7M0 194c42 3 59-11 85-6 35 6 49 16 84 4 27-10 48-7 71-1" fill="none" stroke={light} strokeOpacity=".33" />
    <ellipse cx="123" cy="185" rx="111" ry="32" fill={mist} opacity=".5" />
    <path d="m162 72 2.5 6.3 6.3 2.6-6.3 2.6-2.5 6.3-2.5-6.3-6.3-2.6 6.3-2.6Zm31 53 1.6 3.8 3.8 1.6-3.8 1.5-1.6 3.8-1.6-3.8-3.8-1.5 3.8-1.6Z" fill={light} />
  </>
}

function VintageMic({ metal, glass, light, tone }) {
  return <>
    <path d="M18 151c33-54 96-41 145-65 22-11 41-28 52-53-12 61-57 70-96 83-40 13-63 13-101 35Z" fill={glass} opacity=".8" />
    <path d="M20 155c48-45 91-31 150-64 26-15 36-27 45-45M17 163c50-47 102-33 162-67 22-13 30-26 37-36" fill="none" stroke={light} strokeOpacity=".46" />
    <path d="M78 109v18a42 42 0 0 0 84 0v-18m-42 60v20" fill="none" stroke={tone} strokeWidth="8" />
    <path d="M76 109v18a44 44 0 0 0 88 0v-18m-44 62v17" fill="none" stroke={metal} strokeWidth="5" />
    <path d="M92 185h56l12 13v5H80v-5Z" fill={metal} stroke={light} strokeOpacity=".84" strokeWidth="1.8" />
    <rect x="89" y="39" width="62" height="116" rx="28" fill={metal} stroke={light} strokeWidth="2" />
    <rect x="97" y="46" width="46" height="88" rx="21" fill="#100c1c" stroke={tone} strokeWidth="1.3" />
    <path d="M106 59v55m7-64v71m7-72v76m7-75v70m7-62v55M98 70h44m-44 7h44m-44 8h44m-44 8h44m-44 8h44m-44 8h44" stroke={light} strokeOpacity=".65" strokeWidth="1.15" />
    <path d="M93 126c15 15 39 17 54 0m-52 8c13 14 36 15 50 1" fill="none" stroke={light} strokeWidth="1.7" />
    <path d="M38 181c42-17 118-10 172-67-31 57-102 59-172 75Z" fill={glass} />
    <path d="M46 183c51-14 113-14 157-59" fill="none" stroke={tone} strokeWidth="2" />
  </>
}

function RoseCassette({ metal, glass, light, tone }) {
  return <>
    <path d="M33 172c28 12 48 12 85-10 43-26 62-3 96-25M24 183c36 8 55-9 83-10 40-3 68 10 106-24m-172 29c3-15 11-23 26-30m96 23c10 3 19 11 21 23" fill="none" stroke={tone} strokeWidth="2.2" />
    <path d="M53 156c-11-4-20 2-22 10 10 4 17 1 22-10m119 25c4-8 16-11 26-5-3 9-16 12-26 5m26-38c-2-12 5-21 18-24 1 12-5 20-18 24" fill={glass} stroke={tone} />
    <g transform="rotate(-12 120 114)">
      <path d="M49 72h147l12 11v67l-14 17H55l-16-13V84Z" fill="#090910" stroke={tone} strokeWidth="2" />
      <path d="M43 79h147l11 10v58l-11 12H43l-7-10V88Z" fill={metal} stroke={light} strokeWidth="2" />
      <path d="M43 79h147l11 10H36l7-10Z" fill={light} opacity=".1" />
      <path d="M56 97h130v25H56z" fill="#0d0b16" stroke={light} strokeOpacity=".65" />
      <path d="M85 104h66v11H85z" fill={glass} stroke={tone} />
      <circle cx="76" cy="109.5" r="10" fill={metal} stroke={light} strokeWidth="1.5" />
      <circle cx="162" cy="109.5" r="10" fill={metal} stroke={light} strokeWidth="1.5" />
      <path d="M76 104v11m-5.5-5.5h11m80.5-5.5v11m-5.5-5.5h11M95 110h45" stroke={light} strokeWidth="1.2" />
      <path d="m65 132-8 18h123l-9-18ZM47 93h3m130 42h7" fill="#161421" stroke={light} strokeOpacity=".5" />
      <path d="M79 141h75m-62 4h45" stroke={tone} strokeWidth="1.5" />
    </g>
    <path d="M36 168c5-11 16-13 21-7 4-4 11-2 12 5 5 4 3 11-3 14-5 10-22 9-29-2-6-2-7-7-1-10Z" fill="#531329" stroke="#c52b58" strokeWidth="1.2" />
    <path d="M37 170c9-6 22 2 25-7m-20 15c11 4 21-1 19-9-4-4-11-3-9 3l5 2m-17 7c11 5 22 4 25-3" fill="none" stroke="#ed8ca6" strokeOpacity=".72" />
  </>
}

function CrimsonSummit({ light, tone, glass, mist }) {
  return <>
    <circle cx="120" cy="97" r="63" fill={glass} stroke={light} strokeWidth="2" />
    <circle cx="120" cy="97" r="69.5" fill="none" stroke={tone} strokeOpacity=".5" />
    <path d="M63 83h115M57 98h127M61 111h121m-107 12h95m-78 10h56" stroke={light} strokeOpacity=".25" strokeWidth="1.2" />
    <path d="m0 158 35-32 26 9 31-35 24 29 25-20 33 25 25-19 41 26v86H0Z" fill="#27141f" stroke={tone} strokeOpacity=".54" />
    <path d="m0 184 53-46 32 19 41-33 33 27 22-18 59 37v57H0Z" fill="#15121e" stroke="#764054" />
    <path d="m0 194 51-33 27 13 30-19 29 24 35-41 68 47v55H0Z" fill="#090910" stroke={tone} strokeOpacity=".56" />
    <path d="m20 187 31-26 27 13-19-4m84 2 29-34 25 16-13-5m-81 15 5-9 29 24" fill="none" stroke={light} strokeOpacity=".31" />
    <ellipse cx="119" cy="164" rx="119" ry="32" fill={mist} opacity=".51" />
  </>
}

function HeadsetWave({ metal, glass, light, tone, mist }) {
  return <>
    <ellipse cx="120" cy="179" rx="88" ry="28" fill={mist} />
    <path d="M47 122v-13a73 73 0 0 1 146 0v13" fill="none" stroke={light} strokeWidth="17" strokeOpacity=".75" />
    <path d="M47 123v-14a73 73 0 0 1 146 0v14" fill="none" stroke={metal} strokeWidth="14" />
    <path d="M59 102a61 61 0 0 1 122 0" stroke={tone} strokeWidth="1.5" fill="none" />
    <path d="m41 112 19-3 17 9v49l-14 13-21-6-9-14v-34Z" fill={metal} stroke={light} strokeWidth="1.8" />
    <path d="m199 112-19-3-17 9v49l14 13 21-6 9-14v-34Z" fill={metal} stroke={light} strokeWidth="1.8" />
    <path d="m57 116 13 9v37l-10 11-9-5v-43Zm126 0-13 9v37l10 11 9-5v-43Z" fill={glass} stroke={tone} />
    <path d="M78 139h12l8-8 8 13 8-26 8 43 10-37 9 22 9-7h13" fill="none" stroke={tone} strokeWidth="7" opacity=".3" />
    <path d="M78 139h12l8-8 8 13 8-26 8 43 10-37 9 22 9-7h13" fill="none" stroke={light} strokeWidth="2.6" strokeLinejoin="round" />
    <path d="M41 132v20m158-20v20" stroke={light} strokeOpacity=".7" strokeWidth="2" />
  </>
}

function FocusRings({ metal, glass, light, tone }) {
  return <>
    <circle cx="120" cy="116" r="83" fill="#100b19" fillOpacity=".61" stroke={tone} strokeWidth="3" strokeDasharray="4 14" />
    <circle cx="120" cy="116" r="72" fill="none" stroke={metal} strokeWidth="8" />
    <circle cx="120" cy="116" r="66" fill="none" stroke={light} strokeWidth="1.2" opacity=".83" />
    <circle cx="120" cy="116" r="53" fill="none" stroke={tone} strokeWidth="6" strokeDasharray="46 12 12 14" />
    <circle cx="120" cy="116" r="37" fill="none" stroke={light} strokeOpacity=".72" strokeWidth="1.5" />
    <path d="M120 29v24m0 126v24M33 116h24m126 0h24m-142-54 9 9m91 90 9 9m0-108-9 9m-91 90-9 9" stroke={light} strokeWidth="1.5" />
    <path d="M120 86 145 115l-25 29-25-29Z" fill={glass} stroke={light} strokeWidth="1.8" />
    <path d="m120 86 5 30-5 28-5-28Zm-25 29 30 1 20-1m-25-86v8" fill={light} />
    <path d="M129 50a67 67 0 0 1 49 33m-74 98a66 66 0 0 1-45-46" stroke={tone} strokeWidth="4" fill="none" />
  </>
}

function NightCitadel({ metal, light, glass, tone, mist }) {
  return <>
    <circle cx="132" cy="80" r="50" fill={metal} stroke={light} strokeWidth="1.5" />
    <path d="M101 56c15 11 33 9 49-2m-61 31c26 3 43-10 67-10 16 0 21 4 25 9m-80 19c27 10 40 2 67-5" fill="none" stroke="#393347" strokeOpacity=".49" strokeWidth="2.1" />
    <path d="M0 123c30-9 38-1 63-7 28-6 51-19 76-16 34 4 47-9 101-15v27c-34 11-66 9-99 16-26 4-46 11-81 8-28-3-42 16-60 13Z" fill={glass} />
    <path d="M0 204v-23l20-12 19 9v-43l10-13 11 13v43l10-7v-38l14-19 14 19v10l9-5v-47l13-24 13 24v48l14 9v-30l11-15 12 15v40l9 4v-28l12-17 11 17v40l18-8 20 18v37H0Z" fill="#0a0912" stroke={tone} strokeOpacity=".74" strokeWidth="1.25" />
    <path d="M116 109v-8c0-4 8-4 8 0v8Zm0 17v-8c0-4 8-4 8 0v8Zm-36 21v-7c0-4 8-4 8 0v7Zm74-10v-7c0-4 8-4 8 0v7Zm34 20v-7c0-4 7-4 7 0v7Z" fill={tone} opacity=".85" />
    <path d="M120 67V56m-36 58v-9m74-2V93m33 24v-9M71 169l13-10 14 10m9-17 13-11 13 11m4 26h31" stroke={light} strokeOpacity=".5" fill="none" />
    <ellipse cx="125" cy="180" rx="119" ry="39" fill={mist} opacity=".65" />
    <path d="M0 198c48-10 61 8 101-.5 37-9 80-13 139-1m-240 17c42-8 71 3 119-5 40-5 71-6 121-2" stroke={light} strokeOpacity=".21" fill="none" />
  </>
}

function EnergyShard({ metal, light, glass, tone }) {
  return <>
    <path d="M33 142 119 42l86 100-86 48Z" fill="none" stroke={tone} strokeWidth="3" />
    <path d="M45 148 121 54l75 90-76 39Z" fill="none" stroke={metal} strokeWidth="5" />
    <path d="m128 28-65 93h48l-12 79 75-112h-49Z" fill={glass} stroke={light} strokeWidth="2" />
    <path d="m128 28-17 77 63-17-63 17-12 95 26-87-62 8Z" fill={tone} opacity=".47" />
    <path d="M17 103h37m-28-9h26m141 37h33m-31 10h19" stroke={light} strokeOpacity=".65" />
  </>
}

function RainPrism({ light, glass, tone, mist }) {
  return <>
    <path d="M120 36c-4 29-39 55-39 87 0 23 17 42 39 42s39-19 39-42c0-32-35-58-39-87Z" fill={glass} stroke={light} strokeWidth="2" />
    <path d="M120 36v53l-27 35 27 41 23-42-23-34 25 10" fill={tone} fillOpacity=".48" stroke={tone} strokeWidth="1.2" />
    <ellipse cx="120" cy="178" rx="73" ry="17" fill={mist} stroke={tone} strokeWidth="2" />
    <ellipse cx="120" cy="178" rx="48" ry="11" fill="none" stroke={light} strokeOpacity=".51" />
    <path d="M64 69l-10 20m13 18-10 20m26-71-6 12m101-4-12 26m27 22-16 31m-132-9-5 11" stroke={light} strokeOpacity=".58" />
  </>
}

function OpenBook({ metal, light, glass, tone }) {
  return <>
    <path d="m33 78 10-17 41-7 36 20 36-20 41 7 10 17v86l-51-5-36 23-36-23-51 5Z" fill={metal} stroke={light} strokeWidth="2" />
    <path d="M47 67 83 61l37 19 37-19 36 6v80l-36-4-37 24-37-24-36 4Z" fill={glass} stroke={tone} strokeWidth="2" />
    <path d="M120 80v86m-62-62 25-3 23 13m-48 5 25-2 23 13m29-16 22-13 25 3m-47 26 22-13 25 2M82 79l7 12m65-12-7 12" fill="none" stroke={light} strokeWidth="1.7" strokeOpacity=".78" />
    <path d="m120 47 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill={light} />
    <path d="M26 174h40m109 0h40" stroke={light} strokeOpacity=".5" />
  </>
}

function ForgedWeights({ metal, light, glass, tone }) {
  return <>
    <path d="M57 177c5-48 63-41 59-132 35 18 45 47 31 72 17-6 26-16 33-29 16 41-10 78-43 96Z" fill={glass} stroke={tone} strokeWidth="2" />
    <g transform="rotate(-24 120 125)">
      <path d="M62 119h115v16H62z" fill={metal} stroke={light} strokeWidth="2" />
      <path d="m39 93 24-4 12 13v50l-13 10-23-4-10-14v-38Zm163 0-24-4-12 13v50l13 10 23-4 10-14v-38Z" fill={metal} stroke={light} strokeWidth="2" />
      <path d="M48 101v46m12-45v46m132-47v46m-12-45v46m-97-20h70" fill="none" stroke={tone} strokeWidth="2.4" />
    </g>
    <path d="M25 181h49m98-13h40m-39 8h25" stroke={light} strokeOpacity=".63" />
  </>
}

function NightTransit({ metal, light, glass, tone, mist }) {
  return <>
    <path d="M0 143 33 122l26 8 27-23 19 14 20-15 26 19 29-17 60 41v51H0Z" fill={glass} stroke={tone} strokeOpacity=".59" />
    <ellipse cx="120" cy="123" rx="115" ry="22" fill={mist} opacity=".7" />
    <path d="M15 199 111 116h23l103 83Z" fill={metal} stroke={light} strokeWidth="2" />
    <path d="m30 190 80-68h25l88 68m-99-69v12m1 8v11m0 15v18" fill="none" stroke={tone} strokeWidth="2" />
    <path d="M46 164V82l22-14 19 14v53m61 0V82l21-14 21 14v82M48 88l38 27m63 0 40-27" fill="none" stroke={light} strokeWidth="2.2" />
    <path d="M56 75v69m123-69v69" stroke={tone} strokeOpacity=".8" strokeWidth="1.5" />
    <path d="m120 46 2 9 9 2-9 2-2 9-2-9-9-2 9-2Z" fill={light} />
  </>
}

function RecordSanctum({ metal, light, glass, tone }) {
  return <>
    <path d="M33 174V89l87-54 87 54v85l-87 33Z" fill={glass} stroke={metal} strokeWidth="3" />
    <path d="M41 169V94l79-49 79 49v75l-79 29Z" fill="#080810" stroke={tone} strokeWidth="1.5" />
    <ellipse cx="121" cy="120" rx="62" ry="67" transform="rotate(-21 121 120)" fill={metal} stroke={light} strokeWidth="2" />
    <ellipse cx="121" cy="120" rx="54" ry="60" transform="rotate(-21 121 120)" fill="none" stroke={tone} strokeWidth="1.6" />
    <ellipse cx="121" cy="120" rx="45" ry="50" transform="rotate(-21 121 120)" fill="none" stroke={light} strokeWidth="1.1" opacity=".45" />
    <ellipse cx="121" cy="120" rx="37" ry="40" transform="rotate(-21 121 120)" fill="none" stroke={tone} strokeWidth="1.5" />
    <path d="m121 99 19 21-19 21-19-21Z" fill={glass} stroke={light} strokeWidth="2" />
    <path d="m121 113 6 7-6 7-6-7Z" fill={light} />
  </>
}

function NightSax({ metal, glass, light, tone }) {
  return <>
    <ellipse cx="124" cy="128" rx="90" ry="64" transform="rotate(-35 124 128)" fill="none" stroke={tone} strokeOpacity=".67" strokeWidth="2" />
    <path d="m75 44 33 12-6 9-34-11Z" fill={metal} stroke={light} strokeWidth="1.5" />
    <path d="M103 60c36 6 18 45 6 78-9 26 11 37 27 26 10-7 7-21 4-35l-5-19 25-7 9 23c11 30 6 49-15 64-25 16-64 8-71-21-6-23 3-39 12-61 5-11 15-31 4-36Z" fill={metal} stroke={light} strokeWidth="2.2" />
    <ellipse cx="147" cy="106" rx="20" ry="9" transform="rotate(-15 147 106)" fill={glass} stroke={light} strokeWidth="1.5" />
    <path d="M116 83c-2 26-28 66-19 89 7 17 27 20 45 12m1-68 7 30c2 11-3 22-11 26" fill="none" stroke={tone} strokeWidth="2" />
    <path d="M108 92h9m-14 12h10m-14 12h10m-15 12h10m-13 12h9" stroke={light} strokeWidth="2" />
  </>
}

function ElectricGuitar({ metal, glass, light, tone }) {
  return <>
    <path d="M49 148c-3-17 1-36 12-42 9-5 20 2 31 9l16-2 48-63 10 8-44 67-2 13c2 13 4 27-3 38-9 14-32 22-50 10-13-9-18-24-18-38Z" fill={glass} stroke={light} strokeWidth="2.3" />
    <path d="m94 142 63-93 10 8-63 91ZM155 54l11-23 17-3 4 9-14 22Z" fill={metal} stroke={light} strokeWidth="1.7" />
    <path d="M62 117c12-4 19 9 29 14l-16 26c-6 7-14 2-16-5-3-10-3-23 3-35Z" fill={metal} stroke={tone} strokeWidth="2" />
    <path d="m84 150 79-110m-74 114 80-112m-94 14 47 22m-91 32 11-5" fill="none" stroke={light} strokeOpacity=".73" strokeWidth="1.3" />
    <path d="m168 32-1-6m7 8 2 5m1-10 2-6m4 12 6 5M93 161l10 6m-12 4 5 3" stroke={light} strokeWidth="1.8" />
    <path d="M26 166c40 23 104 7 175-49m-169 62c58 16 124-8 177-46" stroke={tone} strokeOpacity=".43" fill="none" />
  </>
}

function SynthArray({ metal, glass, light, tone }) {
  return <>
    <path d="M45 52h151l17 19-21 107H36l-10-15V80Z" fill={metal} stroke={light} strokeWidth="2" />
    <path d="M45 72h156l-17 91H41Z" fill="#100e1b" stroke={tone} strokeWidth="1.8" />
    <path d="M53 124h135l-5 27H48Z" fill={glass} stroke={light} strokeOpacity=".64" />
    <path d="m68 124-5 27m22-27-5 27m22-27-5 27m22-27-5 27m22-27-5 27m22-27-5 27m22-27-5 27" stroke={light} strokeWidth="1.5" />
    <path d="M63 85h44v23H59Zm58 0h65l-4 23h-65Z" fill={glass} stroke={tone} strokeWidth="1.4" />
    <path d="M65 98h7l4-8 6 14 7-9 4 3h10m25-1h45m-38-7v14m16-14v14m15-14v14" stroke={light} strokeWidth="1.6" fill="none" />
    <path d="m43 179-8 20h147l12-20" fill="none" stroke={tone} strokeOpacity=".59" />
  </>
}

function StreetDeck({ metal, glass, light, tone }) {
  return <>
    <path d="M29 74h177l11 20-15 77-12 12H36l-13-14-10-65Z" fill={metal} stroke={light} strokeWidth="2" />
    <path d="M31 91h175l-13 76H41Z" fill={glass} stroke={tone} strokeWidth="1.5" />
    <ellipse cx="93" cy="128" rx="46" ry="34" fill="#090810" stroke={light} strokeWidth="2" />
    <ellipse cx="93" cy="128" rx="37" ry="27" fill="none" stroke={tone} strokeWidth="2" />
    <ellipse cx="93" cy="128" rx="27" ry="20" fill="none" stroke={light} strokeOpacity=".47" />
    <ellipse cx="93" cy="128" rx="10" ry="7" fill={glass} stroke={light} strokeWidth="1.5" />
    <path d="M177 103h10v12h-10zM161 120v36m-10-30h9m9 24h13m-40 5h10" fill={glass} stroke={light} strokeWidth="2" />
    <path d="m41 70 12-9h130l10 9M47 185l-6 8m129-8 8 8" fill="none" stroke={tone} strokeWidth="2" />
  </>
}

export const categoryScenes = {
  vpop: { label: 'V-Pop', tone: '#c52b58', light: '#f1a8be', depth: '#390f28', Foreground: CrystalStar },
  indie: { label: 'Indie Việt', tone: '#567bff', light: '#ccd3ed', depth: '#151d3d', Foreground: SilverMoon },
  rnb: { label: 'R&B / Soul', tone: '#9254ff', light: '#dcc5ff', depth: '#26113d', Foreground: VintageMic },
  lofi: { label: 'Lofi', tone: '#7142dd', light: '#c9c2df', depth: '#1f152d', Foreground: RoseCassette },
  ballad: { label: 'Ballad', tone: '#c52b58', light: '#e8939f', depth: '#431624', Foreground: CrimsonSummit },
  chill: { label: 'Chill / Focus', tone: '#567bff', light: '#ccd3ed', depth: '#101c37', Foreground: HeadsetWave },
  focus: { label: 'Tập trung', tone: '#9254ff', light: '#e1caff', depth: '#200b43', Foreground: FocusRings },
  late_night: { label: 'Đêm muộn', tone: '#7142dd', light: '#ccd3ed', depth: '#181132', Foreground: NightCitadel },
  energetic: { label: 'Năng lượng / Hưng phấn', tone: '#567bff', light: '#d2e0ff', depth: '#172858', Foreground: EnergyShard },
  melancholy: { label: 'Trầm lắng / U buồn', tone: '#567bff', light: '#c1d3ff', depth: '#19233d', Foreground: RainPrism },
  study_work: { label: 'Học tập / Làm việc', tone: '#9254ff', light: '#c9c2df', depth: '#221736', Foreground: OpenBook },
  workout: { label: 'Tập luyện / Thể thao', tone: '#c52b58', light: '#e8bed0', depth: '#350e23', Foreground: ForgedWeights },
  travel_commute: { label: 'Di chuyển / Đi lại', tone: '#7142dd', light: '#ccd3ed', depth: '#20143a', Foreground: NightTransit },
  collection: { label: 'Tuyển tập AuraTune', tone: '#9254ff', light: '#ccd3ed', depth: '#1b142d', Foreground: RecordSanctum },
  jazz: { label: 'Jazz', tone: '#567bff', light: '#ccd3ed', depth: '#25203a', Foreground: NightSax },
  rock: { label: 'Rock / Metal', tone: '#c52b58', light: '#efbdcc', depth: '#351527', Foreground: ElectricGuitar },
  electronic: { label: 'Nhạc điện tử', tone: '#567bff', light: '#ccd3ed', depth: '#121c39', Foreground: SynthArray },
  hiphop: { label: 'Hip-hop / Rap', tone: '#9254ff', light: '#cdd7f6', depth: '#24143b', Foreground: StreetDeck },
}
