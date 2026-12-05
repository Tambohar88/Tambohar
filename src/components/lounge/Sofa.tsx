import { COLORS } from '../../config/layout'
import { LOUNGE } from '../../config/lounge'
import { B, C, MAT } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { FloatingLabel } from '../FloatingLabel'
import { SelectionPad, useSelectable } from '../interaction/useSelectable'
import { LIGHT_MAT } from './lights'
import { cameraCommands, notify } from '../../state/store'

/**
 * Sofa L modular 5 dudukan.
 * Bagian utama (3 dudukan) menghadap TV (-X), bagian samping (2 dudukan) menghadap -Z.
 * Dibangun langsung di koordinat dunia dari config/lounge.ts.
 */
export function Sofa() {
  const { hovered, selected, handlers } = useSelectable('sofa', () => {
    cameraCommands.focusZone('gaming')
    notify('Menuju Gaming Lounge')
  })
  const { main, ret } = LOUNGE.sofa
  const BASE = 0.24 // tinggi plinth
  const SEAT = 0.2 // tebal bantal dudukan
  const BACK_T = 0.2 // tebal sandaran
  const ARM_T = 0.2
  const ARM_H = 0.62
  const BACK_H = LOUNGE.sofa.backH

  // ---- geometri turunan ----
  const mx0 = main.x[0]
  const mx1 = main.x[1]
  const mz0 = main.z[0]
  const mz1 = main.z[1]
  const rx0 = ret.x[0]
  const rz0 = ret.z[0]
  const rz1 = ret.z[1]
  const seatX0 = mx0
  const seatX1 = mx1 - BACK_T
  const mainSeatZ0 = mz0 + ARM_T
  const mainSeatZ1 = rz1 - BACK_T
  const retSeatX0 = rx0 + ARM_T
  const retSeatX1 = mx0
  const retSeatZ0 = rz0
  const retSeatZ1 = rz1 - BACK_T
  const nMain = 3
  const nRet = 2
  const mainLen = (mainSeatZ1 - mainSeatZ0) / nMain
  const retLen = (retSeatX1 - retSeatX0) / nRet
  const gap = 0.012

  return (
    <group name="sofa" {...handlers}>
      <SelectionPad
        w={mx1 - rx0 + 0.3}
        d={mz1 - mz0 + 0.3}
        position={[(rx0 + mx1) / 2, 0.012, (mz0 + mz1) / 2]}
        color={COLORS.magenta}
        hovered={hovered}
        selected={selected}
      />
      <MergeStatic>
        {/* ===== plinth (badan bawah) ===== */}
        <B p={[(mx0 + mx1) / 2, 0.15, (mz0 + mz1) / 2]} s={[mx1 - mx0 - 0.04, 0.18, mz1 - mz0 - 0.04]} m={MAT.fabricDark} shadow />
        <B p={[(rx0 + mx0) / 2, 0.15, (rz0 + rz1) / 2]} s={[mx0 - rx0, 0.18, rz1 - rz0 - 0.04]} m={MAT.fabricDark} shadow />
        {/* kaki logam */}
        {[
          [mx0 + 0.06, mz0 + 0.06],
          [mx1 - 0.06, mz0 + 0.06],
          [mx1 - 0.06, mz1 - 0.06],
          [rx0 + 0.06, rz0 + 0.06],
          [rx0 + 0.06, rz1 - 0.06],
          [mx0 - 0.04, rz0 + 0.06],
        ].map(([x, z], i) => (
          <C key={i} p={[x, 0.03, z]} s={[0.05, 0.06, 0.05]} m={MAT.chrome} lowPoly />
        ))}

        {/* ===== bantal dudukan ===== */}
        {Array.from({ length: nMain }, (_, i) => (
          <B
            key={'ms' + i}
            p={[(seatX0 + seatX1) / 2, BASE + SEAT / 2, mainSeatZ0 + mainLen * (i + 0.5)]}
            s={[seatX1 - seatX0 - gap, SEAT, mainLen - gap]}
            m={MAT.fabricMid}
            shadow
          />
        ))}
        {Array.from({ length: nRet }, (_, i) => (
          <B
            key={'rs' + i}
            p={[retSeatX0 + retLen * (i + 0.5), BASE + SEAT / 2, (retSeatZ0 + retSeatZ1) / 2]}
            s={[retLen - gap, SEAT, retSeatZ1 - retSeatZ0 - gap]}
            m={MAT.fabricMid}
            shadow
          />
        ))}

        {/* ===== sandaran (rangka) ===== */}
        <B p={[mx1 - BACK_T / 2, (0.06 + BACK_H) / 2, (mz0 + mz1) / 2]} s={[BACK_T, BACK_H - 0.06, mz1 - mz0]} m={MAT.fabricDark} shadow />
        <B p={[(rx0 + mx1 - BACK_T) / 2, (0.06 + BACK_H) / 2, rz1 - BACK_T / 2]} s={[mx1 - BACK_T - rx0, BACK_H - 0.06, BACK_T]} m={MAT.fabricDark} shadow />
        {/* bantal sandaran */}
        {Array.from({ length: nMain }, (_, i) => (
          <B
            key={'mb' + i}
            p={[mx1 - BACK_T - 0.07, BASE + SEAT + 0.2, mainSeatZ0 + mainLen * (i + 0.5)]}
            s={[0.14, 0.38, mainLen - 0.03]}
            r={[0, 0, 0.12]}
            m={MAT.fabricMid}
          />
        ))}
        {Array.from({ length: nRet }, (_, i) => (
          <B
            key={'rb' + i}
            p={[retSeatX0 + retLen * (i + 0.5), BASE + SEAT + 0.2, rz1 - BACK_T - 0.07]}
            s={[retLen - 0.03, 0.38, 0.14]}
            r={[-0.12, 0, 0]}
            m={MAT.fabricMid}
          />
        ))}
        {/* sandaran tangan */}
        <B p={[(mx0 + mx1 - BACK_T) / 2, ARM_H / 2 + 0.03, mz0 + ARM_T / 2]} s={[mx1 - mx0 - BACK_T, ARM_H - 0.06, ARM_T]} m={MAT.fabricDark} shadow />
        <B p={[rx0 + ARM_T / 2, ARM_H / 2 + 0.03, (rz0 + rz1 - BACK_T) / 2]} s={[ARM_T, ARM_H - 0.06, rz1 - rz0 - BACK_T]} m={MAT.fabricDark} shadow />
        {/* piping putih di atas sandaran */}
        <B p={[mx1 - BACK_T / 2, BACK_H + 0.006, (mz0 + mz1) / 2]} s={[BACK_T + 0.01, 0.012, mz1 - mz0 + 0.01]} m={MAT.leatherWhite} />
        <B p={[(rx0 + mx1) / 2, BACK_H + 0.006, rz1 - BACK_T / 2]} s={[mx1 - rx0, 0.012, BACK_T + 0.01]} m={MAT.leatherWhite} />

        {/* bantal hias biru & ungu */}
        <B p={[seatX0 + 0.25, BASE + SEAT + 0.17, mainSeatZ0 + 0.18]} s={[0.36, 0.34, 0.12]} r={[0.25, 0.5, 0.1]} m={MAT.fabricBlue} />
        <B p={[seatX1 - 0.12, BASE + SEAT + 0.17, mainSeatZ1 - 0.2]} s={[0.12, 0.34, 0.36]} r={[0, 0.7, 0.2]} m={MAT.fabricPurple} />
        <B p={[retSeatX0 + 0.2, BASE + SEAT + 0.17, retSeatZ1 - 0.1]} s={[0.36, 0.34, 0.12]} r={[-0.2, 0.3, 0]} m={MAT.fabricBlue} />
      </MergeStatic>

      {/* underglow RGB (warnanya mengikuti mode lampu lounge) */}
      <B p={[mx0 - 0.005, 0.07, (mz0 + rz0) / 2]} s={[0.01, 0.012, rz0 - mz0 - 0.1]} m={LIGHT_MAT.loungeA} />
      <B p={[(rx0 + mx0) / 2, 0.07, rz0 - 0.005]} s={[mx0 - rx0 - 0.1, 0.012, 0.01]} m={LIGHT_MAT.loungeB} />

      <FloatingLabel text="Sofa L · 5 dudukan" color={COLORS.magenta} position={[(mx0 + mx1) / 2, 1.35, (mz0 + mz1) / 2]} visible={hovered || selected} />
    </group>
  )
}
