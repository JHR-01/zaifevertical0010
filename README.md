# zaifevertical0010 — Vertical Work Page

SAPUI5 1.136.20 / Fiori Elements V4 Object Page + FPM Custom Section / OData V4 Mock Server.
SAP 백엔드와 인증 정보 없이 실행된다. (UI5 라이브러리는 `https://ui5.sap.com`에서 받으므로 인터넷 연결은 필요하다.)

## 실행

```cmd
npm install
npm start               # http://localhost:8080/test/flp.html#app-preview
npm run start-remote    # 원격(모바일) 접속 허용
npm run build
```

`ui5.yaml`은 빌드용, `ui5-mock.yaml`은 실행(Mock)용이다.
`dist/`는 배포 검증을 거치지 않았다.

## 구조

| 파일 | 역할 |
|---|---|
| `webapp/Component.js` | 내부 해시가 비어 있으면 고정 키 Root(`ROOT1`)로 진입 |
| `webapp/manifest.json` | Object Page 라우트 1개, Custom Section 1개(WorkContent), 헤더 액션 계획정보, Controller Extension |
| `webapp/ext/fragment/` | WorkContent(IconTabBar: Section 01/02), DataPopup |
| `webapp/ext/controller/ObjectPageExt.controller.js` | Execute/선택확정 Action 호출, Master-Detail 연결 |
| `webapp/annotations/annotation.xml` | HeaderInfo, FieldGroup, LineItem, 추가/삭제 숨김 |
| `webapp/localService/` | metadata, Mock 데이터, `Root.js`(createItem Mock), `Masters.js`(confirmSelection Mock) |

## 구현 시 결정한 사항

- Items, Masters, Details는 Root의 Composition이며 Draft를 사용한다.
- 수정 가능 필드: Form(Title, Description, Plant), Master(Quantity, Remark). 나머지는 `Core.Computed`.
- `Execute`(Items 테이블)는 Bound Action `createItem`이며 Display/Edit 모드 모두에서 항상 활성화된다. Items 테이블은 최초 진입 시 Binding Context를 지정하지 않아 조회 요청이 발생하지 않고, Execute 이후에만 조회한다(새로고침 시 다시 빈 상태). Mock은 Display 모드에서는 Active Item을, Edit 모드에서는 Draft Item을 생성한다. Display 모드 생성의 저장 시점은 미확정이다.
- `선택확정`(Details 테이블)은 Master에 바인딩된 Action `confirmSelection`이며 Detail을 다중 선택하고 편집 모드일 때만 활성화된다. 파라미터는 `DetailIDs`(Edm.String, 쉼표 구분) 하나다. Collection 파라미터는 invokeAction 동작을 확인하지 못했고 RAP에서 매핑도 단순하지 않아 Mock 가정으로 문자열을 택했다.
- Master의 Status/ConfirmedCount/ConfirmedQuantity는 Core.Computed이며 확정 시 Mock이 갱신한다. Status는 Criticality로 표시한다.
- Form 필드는 FieldControl ReadOnly이다(Title, Description, Plant).
- 헤더 액션 `계획정보`는 활성 탭의 대상 테이블(Section 01: Items, Section 02: Master)에서 정확히 한 행을 선택했을 때만 활성화된다(`planInfo>/enabled` UI 상태 모델). 팝업은 선택 행 Context를 Dialog에 지정하고 `_Plan` Navigation(Items/Masters → PopupData, `ID`→`SourceID`)으로 관련 데이터만 조회한다. 팝업의 `this`(ExtensionAPI) 사용은 실행으로 확인했다.
- 모든 Macro Table은 `rowCountMode="Interactive"`, `widthIncludingColumnHeader="true"`이며 Items는 15행, Master는 8행이다. 1.136.20 Macro Table의 직접 XML 속성으로 지원됨을 API 문서와 실행(`sap.ui.table.rowmodes.Interactive`)으로 확인했다. 기존 HTML5 `CssDefaults` 고정 너비는 제거했다.
- Master Table은 `selectionMode="ForceSingle"`. `Single`은 선택이 필요한 Action이 없으면 선택이 꺼진다.
- Master Table은 Grid Table이다. 행 선택기를 다시 누르면 선택이 해제되고 Detail이 비워진다.
- 모든 테이블(Items, Masters, Details, Popup)은 Grid Table이다. 휴대폰에서는 넘치는 컬럼을 가로 스크롤로 본다.
- Section은 단일 Custom Section 안의 IconTabBar로 전환한다. v0.2 스펙이 이전의 `sectionLayout: "Tabs"` 방식을 대체했다.
- 화면 라벨은 영어/한국어가 섞여 있다. 필드 라벨은 metadata, 버튼 텍스트는 i18n에서 온다.

## Mock Server 제약

- 데이터는 서버 메모리에만 있고 재시작하면 초기화된다.
- Validation, Determination, 권한, Lock, ETag 같은 업무 로직은 검증되지 않는다.
- 단일 사용자 기준으로만 확인했다.

## 알려진 사항

- 빌드 시 `localService/mockdata/*.js`가 top-level scope 경고를 낸다(빌드는 성공, Mock 전용 파일이라 dist에서 쓰지 않는다).
- Master는 셀이 아니라 왼쪽 행 선택기를 눌러야 선택된다.
- Edit/Save/Discard로 화면이 다시 바인딩되면 선택이 사라지고 Detail은 비워진다.
- 정렬, 설정 변경 등 그 밖의 재조회 상황은 확인하지 않았다.
- 콘솔에 FLP Sandbox 관련 404(flex, `test/i18n`, `appconfig`)와 `PropertyInfo validation is disabled` 로그가 남는다.

## 실제 백엔드 연결 시 교체할 부분

1. `manifest.json`의 `mainService.uri`
2. `localService/metadata.xml`(RAP 서비스의 metadata), `ui5-mock.yaml`을 대신할 프록시 설정
3. 네임스페이스 `VerticalService`: `annotation.xml`, 컨트롤러의 `CREATE_ACTION`
4. `Component.js`의 `ROOT_PATH`(키 타입/값). Singleton 사용 여부는 백엔드 설계 시 결정
5. Entity/필드명이 달라지면 `annotation.xml`, Fragment의 `metaPath`/`contextPath`
6. `createItem`/`confirmSelection` Action과 SideEffects를 RAP Behavior에 정의 (바인딩 파라미터 경로 확인)
