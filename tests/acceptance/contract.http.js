// 인수 시나리오 14: 서버(Mock) 계약 검증. 의존성 없이 node(18+)로 실행한다.
//   npm run test:contract            (BASE_URL 기본값 http://localhost:8081)
//   BASE_URL=http://localhost:8080 npm run test:contract
// 주의: Mock 데이터를 변경하므로 "방금 시작한(초기 상태의) 서버"에서 실행한다.
//       실제 SAP 시스템 대상으로 사용하지 않는다.
const ROOT = (process.env.BASE_URL || "http://localhost:8081").replace(/\/$/, "");
const BASE = ROOT + "/sap/opu/odata4/zaife/vertical/";
const NS = "VerticalService";

const results = [];
function check(name, actual, expected) {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    results.push({ name, ok, actual, expected });
}

async function call(method, path, body) {
    const res = await fetch(BASE + path, {
        method,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: res.status, json };
}

const master = (id, active) => `Root(ID='ROOT1',IsActiveEntity=${active})/_Masters(ID='${id}',IsActiveEntity=${active})`;
const confirm = (id, active, ids) => call("POST", `${master(id, active)}/${NS}.confirmSelection`, { DetailIDs: ids });
const pick = (m) => m && { Status: m.Status, Crit: m.StatusCriticality, Count: m.ConfirmedCount, Qty: Number(m.ConfirmedQuantity) };
const getMaster = async (id, active) => pick((await call("GET", master(id, active))).json);

(async () => {
    // 사전 조건: 초기 상태의 서버인지 확인
    const initial = await getMaster("M0001", true);
    if (!initial || initial.Status !== "N") {
        console.error(`중단: 초기 상태의 서버가 아닙니다 (M0001 = ${JSON.stringify(initial)}). 서버를 재시작한 뒤 다시 실행하세요.`);
        process.exit(2);
    }

    check("Draft 시작(Edit)", (await call("POST", `Root(ID='ROOT1',IsActiveEntity=true)/${NS}.draftEdit`, { PreserveChanges: true })).status, 200);
    check("Draft가 아닌 행의 확정은 거부", (await confirm("M0001", true, "D0001")).status, 400);

    check("확정(D0001,D0002)", (await confirm("M0001", false, "D0001,D0002")).status, 204);
    check("M0001 확정 결과", await getMaster("M0001", false), { Status: "C", Crit: 3, Count: 2, Qty: 10 });
    check("다른 Master(M0002)는 변경 없음", await getMaster("M0002", false), { Status: "N", Crit: 2, Count: 0, Qty: 0 });

    check("재확정(D0002)", (await confirm("M0001", false, "D0002")).status, 204);
    check("재확정은 이전 결과를 대체", await getMaster("M0001", false), { Status: "C", Crit: 3, Count: 1, Qty: 6 });

    check("다른 Master의 Detail은 거부", (await confirm("M0001", false, "D0003")).status, 400);
    check("선택 없음(빈 값)은 거부", (await confirm("M0001", false, "")).status, 400);
    check("거부 후에도 결과 유지", await getMaster("M0001", false), { Status: "C", Crit: 3, Count: 1, Qty: 6 });

    check("Save 전 Active 행은 미확정", await getMaster("M0001", true), { Status: "N", Crit: 2, Count: 0, Qty: 0 });
    check("Save(draftActivate)", (await call("POST", `Root(ID='ROOT1',IsActiveEntity=false)/${NS}.draftActivate`, {})).status, 200);
    check("Save 후 Active에 반영", await getMaster("M0001", true), { Status: "C", Crit: 3, Count: 1, Qty: 6 });

    await call("POST", `Root(ID='ROOT1',IsActiveEntity=true)/${NS}.draftEdit`, { PreserveChanges: true });
    check("Discard 시나리오: M0003 확정", (await confirm("M0003", false, "D0005,D0006")).status, 204);
    check("Discard(Draft 삭제)", (await call("DELETE", "Root(ID='ROOT1',IsActiveEntity=false)")).status, 204);
    check("Discard 후 M0003은 미확정", await getMaster("M0003", true), { Status: "N", Crit: 2, Count: 0, Qty: 0 });
    check("Discard 후 저장된 M0001은 유지", await getMaster("M0001", true), { Status: "C", Crit: 3, Count: 1, Qty: 6 });

    const failed = results.filter((r) => !r.ok);
    for (const r of results) {
        console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : `\n      expected ${JSON.stringify(r.expected)}\n      actual   ${JSON.stringify(r.actual)}`}`);
    }
    console.log(`\n${results.length - failed.length}/${results.length} 통과`);
    process.exit(failed.length ? 1 : 0);
})().catch((e) => {
    console.error("실행 오류:", e.message);
    process.exit(2);
});
