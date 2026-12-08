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
| `webapp/manifest.json` | Object Page 라우트 1개, Custom Section 2개, Controller Extension |
| `webapp/ext/fragment/` | Section01, Section02, DataPopup |
| `webapp/ext/controller/ObjectPageExt.controller.js` | 생성 Action 호출, Master-Detail 연결, 팝업 |
| `webapp/annotations/annotation.xml` | HeaderInfo, FieldGroup, LineItem, 추가/삭제 숨김 |
| `webapp/localService/` | metadata, Mock 데이터, `Root.js`(createItem Mock) |

## 구현 시 결정한 사항

- Items, Masters, Details는 Root의 Composition이며 Draft를 사용한다.
- 수정 가능 필드: Form(Title, Description, Plant), Master(Quantity, Remark). 나머지는 `Core.Computed`.
- `생성`은 Bound Action `createItem`이며 편집 모드에서만 활성화된다.
- Master Table은 `selectionMode="ForceSingle"`. `Single`은 선택이 필요한 Action이 없으면 선택이 꺼진다.
- Master Table은 Grid Table이다. 행 선택기를 다시 누르면 선택이 해제되고 Detail이 비워진다.
- 모든 테이블(Items, Masters, Details, Popup)은 Grid Table이다. 휴대폰에서는 넘치는 컬럼을 가로 스크롤로 본다.
- Section은 `sectionLayout: "Tabs"`로 탭 전환한다.
- 화면 라벨은 영어/한국어가 섞여 있다. 필드 라벨은 metadata, 버튼 텍스트는 i18n에서 온다.

## Mock Server 제약

- 데이터는 서버 메모리에만 있고 재시작하면 초기화된다.
- Validation, Determination, 권한, Lock, ETag 같은 업무 로직은 검증되지 않는다.
- 단일 사용자 기준으로만 확인했다.

## 알려진 사항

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
6. `createItem` Action과 SideEffects를 RAP Behavior에 정의 (바인딩 파라미터 경로 확인)
