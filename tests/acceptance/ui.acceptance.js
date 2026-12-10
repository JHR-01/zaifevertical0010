// 인수 시나리오 1~14: 화면 검증 (데스크톱 기준, 스펙 v0.4).
// Playwright MCP의 browser_run_code_unsafe에 이 파일을 filename으로 지정해 실행한다.
//   - 프로젝트에 playwright 패키지를 설치하지 않고 MCP의 Playwright를 사용한다.
//   - Mock 데이터를 변경하므로 "방금 시작한(초기 상태의) 서버"에서 실행한다. 실제 SAP 시스템에는 사용하지 않는다.
//   - 서버 계약(시나리오 14)은 `npm run test:contract`로 별도 실행한다.
// 결과: { summary, results[], unexpectedConsoleErrors[] }
async (page) => {
  const BASE = "http://localhost:8081/test/flp.html#app-preview"; // 필요하면 포트를 바꾼다
  const SHOT_DIR = "D:/aiprojects/.playwright-mcp/zaifevertical0010/acceptance"; // 스크린샷 저장 폴더
  const wait = (ms = 2500) => page.waitForTimeout(ms);
  const results = [];
  const check = (id, name, ok, detail) => results.push({ id, name, ok: !!ok, detail: ok ? undefined : detail });

  // 알려진(허용된) 콘솔 오류: FLP Sandbox 404(flex 번들 포함), unload 권한 정책, PropertyInfo 로그
  const KNOWN = [
    /status of 404/,
    /flexibility-bundle|changes-bundle|LrepConnector/,
    /Permissions policy violation: unload/,
    /PropertyInfo validation is disabled/
  ];
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push("PAGEERROR " + String(e)));
  // Items 데이터 요청 감시($metadata 제외): 최초 진입 시 Items를 조회하면 안 된다.
  let itemRequests = [];
  page.on("request", (r) => {
    const u = decodeURIComponent(r.url());
    if (u.includes("/vertical/") && !u.includes("$metadata") && /(_Items|\/Items)(\(|\?|\/|$)/.test(u) && r.method() === "GET") itemRequests.push(u.slice(-120));
  });

  // ---- 헬퍼 -------------------------------------------------------------
  const btn = (name) => page.getByRole("button", { name, exact: true }).first();
  const btnState = async (name) => {
    const b = btn(name);
    if (!(await b.count())) return "absent";
    return (await b.isEnabled()) ? "enabled" : "disabled";
  };
  const tab = async (n) => { await page.getByRole("tab", { name: `Section 0${n}` }).click(); await wait(); };
  const rowSel = (table, n) => page.locator(`[id*="${table}"][id*="rowsel${n}"]:visible`).first();
  const selectRow = async (table, n) => { await rowSel(table, n).click(); await wait(table === "detailsTable" ? 1200 : 2500); };
  const isSelected = async (table, n) => (await rowSel(table, n).getAttribute("aria-selected")) === "true";
  // 테이블의 현재 행 데이터(UI5 바인딩 기준)
  const rows = (table) => page.evaluate((t) => {
    const E = sap.ui.require("sap/ui/core/Element");
    const tbl = E.registry.filter((c) => c.isA("sap.ui.table.Table") && c.getId().includes(t) && c.getDomRef() && c.getDomRef().offsetParent)[0];
    if (!tbl) return null;
    return tbl.getBinding("rows").getCurrentContexts().filter(Boolean).map((c) => c.getObject());
  }, table);
  const ids = async (table) => ((await rows(table)) || []).map((r) => r.ID);
  const masterRow = async (id) => {
    const r = ((await rows("mastersTable")) || []).find((m) => m.ID === id);
    return r && { Status: r.Status, Count: r.ConfirmedCount, Qty: Number(r.ConfirmedQuantity) };
  };
  const dialogs = () => page.locator(".sapMDialog:visible").count();
  // 테이블의 Row Mode와 행 수(sap.ui.table Interactive Row Mode)
  const rowMode = (table) => page.evaluate((t) => {
    const E = sap.ui.require("sap/ui/core/Element");
    const tbl = E.registry.filter((c) => c.isA("sap.ui.table.Table") && c.getId().includes(t))[0];
    const rm = tbl && tbl.getRowMode();
    return rm && { mode: rm.getMetadata().getName(), count: rm.getRowCount() };
  }, table);
  // 팝업 행은 보이는 컬럼만 조회하므로(SourceID 미포함) Description("Plan n of <원천ID>")으로 소속을 판단한다.
  const onlyOf = (list, sourceId) => list.length > 0 && list.every((r) => String(r.Description).endsWith(" of " + sourceId));
  const closePopup = async () => { await page.locator(".sapMDialog:visible").getByRole("button", { name: "닫기" }).click(); await wait(800); };
  const openPopup = async () => { await btn("계획정보").click(); await wait(2000); };
  const editableInputs = (scope) => page.evaluate((s) =>
    [...document.querySelectorAll(`[id*="${s}"] input:not([type=search]):not([type=checkbox]):not([type=radio])`)]
      .filter((e) => e.offsetParent && !e.readOnly && !e.disabled).length, scope);
  const shot = async (name) => { try { await page.screenshot({ path: `${SHOT_DIR}/${name}.png` }); } catch (e) { /* 저장 실패는 결과에 영향 없음 */ } };
  const discard = async () => {
    await page.getByRole("button", { name: "Discard Draft" }).click(); await wait(1500);
    const pop = page.locator(".sapMPopover:visible, .sapMDialog:visible");
    if (await pop.count()) await pop.last().getByRole("button").first().click();
    await wait(4000);
  };

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("about:blank");
    await page.goto(BASE);
    await wait(9000);

    // 1. 앱 열기 / 최초 상태
    const tabs = await page.getByRole("tab").allInnerTexts();
    check(1, "앱 열기: 탭 2개, 헤더에 계획정보/Edit",
      tabs.join() === "Section 01,Section 02" && (await btnState("계획정보")) !== "absent" && (await btnState("Edit")) === "enabled",
      { tabs, plan: await btnState("계획정보"), edit: await btnState("Edit") });
    check(1, "최초: Table 01 빈 상태, Items 조회 요청 없음", (await ids("itemsTable")).length === 0 && itemRequests.length === 0,
      { items: await ids("itemsTable"), itemRequests });
    check(1, "최초: Execute 활성, 계획정보 비활성(선택 없음)", (await btnState("Execute")) === "enabled" && (await btnState("계획정보")) === "disabled",
      { execute: await btnState("Execute"), plan: await btnState("계획정보") });
    const rmItems = await rowMode("itemsTable");
    const rmMasters = await rowMode("mastersTable");
    const rmDetails = await rowMode("detailsTable");
    const INTERACTIVE = "sap.ui.table.rowmodes.Interactive";
    check(1, "Interactive 행 모드: Items 15행, Master 8행, Detail Interactive",
      rmItems && rmItems.mode === INTERACTIVE && rmItems.count === 15 && rmMasters && rmMasters.mode === INTERACTIVE && rmMasters.count === 8 && rmDetails && rmDetails.mode === INTERACTIVE,
      { rmItems, rmMasters, rmDetails });
    await shot("01-open");

    // 2. Display 모드: Section 02 버튼 상태, 시드 데이터
    await tab(2);
    check(2, "Display 모드: 선택확정 비활성", (await btnState("선택확정")) === "disabled", await btnState("선택확정"));
    const seeded = (await rows("mastersTable")) || [];
    check(2, "Master 시드: M0001~M0003 미확정, M0004 확정",
      seeded.length === 4 && seeded.filter((m) => m.Status === "N").length === 3 && (seeded.find((m) => m.ID === "M0004") || {}).Status === "C",
      seeded.map((m) => m.ID + ":" + m.Status));
    check(2, "Section 02에서 선택이 없으면 계획정보 비활성", (await btnState("계획정보")) === "disabled", await btnState("계획정보"));

    // 3. 계획정보: Master 선택 행의 데이터만 표시
    await selectRow("mastersTable", 1);
    check(3, "Master 선택 시 계획정보 활성", (await btnState("계획정보")) === "enabled", await btnState("계획정보"));
    await openPopup();
    const pm = (await rows("popupTable")) || [];
    check(3, "계획정보 팝업(Master M0002): M0002 관련 데이터만 2건",
      (await dialogs()) === 1 && pm.length === 2 && onlyOf(pm, "M0002"), { dialogs: await dialogs(), pm });
    await closePopup();
    check(3, "계획정보 팝업이 닫힘", (await dialogs()) === 0, await dialogs());
    await selectRow("mastersTable", 0);
    await openPopup();
    const pm1 = (await rows("popupTable")) || [];
    check(3, "다른 Master(M0001) 선택 후 팝업: 이전 결과 미혼입", pm1.length === 2 && onlyOf(pm1, "M0001"), pm1);
    await closePopup();

    // 4. Master 선택 -> Detail
    const d1 = await ids("detailsTable");
    check(4, "Master 선택 시 해당 Detail만 표시(M0001)", d1.join() === "D0001,D0002", d1);

    // 5. A -> B -> A, 선택 해제
    await selectRow("mastersTable", 1);
    const d2 = await ids("detailsTable");
    await selectRow("mastersTable", 0);
    const d3 = await ids("detailsTable");
    check(5, "Master 전환 시 Detail 교체(B, 다시 A)", d2.join() === "D0003,D0004" && d3.join() === "D0001,D0002", { d2, d3 });
    check(5, "Master 전환 후 Detail 선택 없음, 선택확정 비활성",
      !(await isSelected("detailsTable", 0)) && (await btnState("선택확정")) === "disabled", await btnState("선택확정"));
    await selectRow("mastersTable", 0); // 선택 해제
    check(5, "Master 선택 해제 시 Detail 비움, 계획정보 비활성",
      (await ids("detailsTable")).length === 0 && (await btnState("계획정보")) === "disabled",
      { details: await ids("detailsTable"), plan: await btnState("계획정보") });
    await selectRow("mastersTable", 0); // 이후 시나리오를 위해 M0001 다시 선택

    // 6. Section 01 (Display): Execute, 단일 선택, 계획정보
    await tab(1);
    check(6, "탭 전환: Section 02의 Master 선택은 무시되어 계획정보 비활성", (await btnState("계획정보")) === "disabled", await btnState("계획정보"));
    check(6, "Display 모드: Execute 활성", (await btnState("Execute")) === "enabled", await btnState("Execute"));
    await btn("Execute").click(); await wait(3500);
    const itemsD = await ids("itemsTable");
    check(6, "Display 모드 Execute: Items 조회 및 I0004 생성(Edit 진입 없음)",
      itemsD.length === 4 && itemsD.includes("I0004") && (await btnState("Edit")) === "enabled", { itemsD, edit: await btnState("Edit") });
    await selectRow("itemsTable", 1);
    await selectRow("itemsTable", 0);
    check(6, "Table 01 단일 선택: 두 번째 선택 시 첫 번째 해제",
      (await isSelected("itemsTable", 0)) && !(await isSelected("itemsTable", 1)), { r0: await isSelected("itemsTable", 0), r1: await isSelected("itemsTable", 1) });
    check(6, "Table 01 행 선택 시 계획정보 활성", (await btnState("계획정보")) === "enabled", await btnState("계획정보"));
    await openPopup();
    const pi = (await rows("popupTable")) || [];
    check(6, "계획정보 팝업(Item I0001): I0001 관련 데이터만 2건", pi.length === 2 && onlyOf(pi, "I0001"), pi);
    await closePopup();
    await selectRow("itemsTable", 1);
    await openPopup();
    const pi2 = (await rows("popupTable")) || [];
    check(6, "다른 Item(I0002) 선택 후 팝업: 이전 결과 미혼입", pi2.length === 2 && onlyOf(pi2, "I0002"), pi2);
    await closePopup();
    await shot("06-display-execute");

    // 7. 새로고침: Table 01 다시 빈 상태, Items 요청 없음, Execute 재실행 가능
    itemRequests = [];
    await page.reload();
    await wait(9000);
    check(7, "새로고침: Table 01 빈 상태, Items 조회 요청 없음", (await ids("itemsTable")).length === 0 && itemRequests.length === 0,
      { items: await ids("itemsTable"), itemRequests });
    check(7, "새로고침: Execute 활성, 계획정보 비활성", (await btnState("Execute")) === "enabled" && (await btnState("계획정보")) === "disabled",
      { execute: await btnState("Execute"), plan: await btnState("계획정보") });

    // 8. Edit 진입 후 Section 01
    await btn("Edit").click(); await wait(4000);
    await tab(1);
    check(8, "Edit: Form 필드가 읽기 전용", (await editableInputs("rootForm")) === 0, await editableInputs("rootForm"));
    check(8, "Edit: Execute 활성", (await btnState("Execute")) === "enabled", await btnState("Execute"));
    await btn("Execute").click(); await wait(3500);
    const itemsAfter = await ids("itemsTable");
    check(8, "Edit 모드 Execute: 서버에 있던 I0004 포함 조회 + I0005 생성",
      itemsAfter.length === 5 && itemsAfter.includes("I0004") && itemsAfter.includes("I0005"), itemsAfter);
    await selectRow("itemsTable", 0);
    await openPopup();
    const pe = (await rows("popupTable")) || [];
    check(8, "계획정보 팝업(Edit, Section 01): 선택 행 관련 데이터만", (await dialogs()) === 1 && pe.length > 0 && onlyOf(pe, "I0001"), pe);
    await closePopup();
    await shot("08-edit");

    // 9. Detail 선택에 따른 선택확정 활성화
    await tab(2);
    if (!(await isSelected("mastersTable", 0))) await selectRow("mastersTable", 0);
    check(9, "Edit: Detail 미선택이면 선택확정 비활성", (await btnState("선택확정")) === "disabled", await btnState("선택확정"));
    await selectRow("detailsTable", 0);
    await selectRow("detailsTable", 1);
    check(9, "Edit: Detail 선택 시 선택확정 활성", (await btnState("선택확정")) === "enabled", await btnState("선택확정"));

    // 10. 확정
    await btn("선택확정").click(); await wait(3500);
    const m1 = await masterRow("M0001");
    check(10, "선택확정: M0001이 확정 상태, 건수 2, 수량 10", m1 && m1.Status === "C" && m1.Count === 2 && m1.Qty === 10, m1);
    await shot("10-confirmed");

    // 11. 다른 Master 확정 시 기존 확정 유지
    await selectRow("mastersTable", 1);
    await selectRow("detailsTable", 0);
    await btn("선택확정").click(); await wait(3500);
    const m1b = await masterRow("M0001");
    const m2 = await masterRow("M0002");
    check(11, "M0002 확정(건수 1, 수량 12), M0001은 유지",
      m2 && m2.Status === "C" && m2.Count === 1 && m2.Qty === 12 && m1b && m1b.Status === "C" && m1b.Count === 2, { m1b, m2 });

    // 12. Save
    await btn("Save").click(); await wait(5000);
    await tab(2);
    const m1s = await masterRow("M0001");
    const m2s = await masterRow("M0002");
    check(12, "Save: Display로 복귀, 확정 유지", (await btnState("Edit")) === "enabled" && m1s && m1s.Status === "C" && m2s && m2s.Status === "C", { edit: await btnState("Edit"), m1s, m2s });
    await tab(1);
    const savedItems = await ids("itemsTable");
    check(12, "Save: 새 Item(I0004, I0005) 유지", savedItems.includes("I0004") && savedItems.includes("I0005"), savedItems);
    await shot("12-saved");

    // 13. Discard
    await btn("Edit").click(); await wait(4000);
    await tab(2);
    await selectRow("mastersTable", 2);
    await selectRow("detailsTable", 0);
    await btn("선택확정").click(); await wait(3500);
    const m3d = await masterRow("M0003");
    await discard();
    await tab(2);
    const m3 = await masterRow("M0003");
    const m1r = await masterRow("M0001");
    check(13, "Discard: Draft에서 확정했던 M0003이 미확정으로 복원", m3d && m3d.Status === "C" && m3 && m3.Status === "N", { m3d, m3 });
    check(13, "Discard: 이전에 저장한 M0001은 유지", m1r && m1r.Status === "C", m1r);
    await shot("13-discarded");
  } catch (e) {
    check("ERR", "시나리오 실행 중 예외", false, String(e).slice(0, 300));
    await shot("error");
  }

  // 14. 콘솔 오류: 기준 목록 외의 오류가 없어야 한다
  const unexpected = consoleErrors.filter((t) => !KNOWN.some((re) => re.test(t))).map((t) => t.slice(0, 200));
  check(14, "콘솔: 기준 목록 외 신규 오류 없음", unexpected.length === 0, unexpected);

  const failed = results.filter((r) => !r.ok);
  return {
    summary: `${results.length - failed.length}/${results.length} 통과` + (failed.length ? ` (실패 ${failed.length})` : ""),
    results: results.map((r) => `${r.ok ? "PASS" : "FAIL"} [${r.id}] ${r.name}${r.ok ? "" : " :: " + JSON.stringify(r.detail)}`),
    unexpectedConsoleErrors: unexpected
  };
}
