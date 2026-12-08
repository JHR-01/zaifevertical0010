sap.ui.define(["sap/fe/core/AppComponent", "sap/ui/core/routing/HashChanger"], function (AppComponent, HashChanger) {
    "use strict";

    // 단일 Root 인스턴스의 고정 키. 실제 백엔드 연결 시 교체한다.
    const ROOT_PATH = "Root(ID='ROOT1',IsActiveEntity=true)";

    return AppComponent.extend("zaifevertical0010.Component", {
        metadata: {
            manifest: "json"
        },

        init: function () {
            const oHashChanger = HashChanger.getInstance();
            // List Report가 없으므로 앱 내부 해시가 비어 있으면 Root Object Page로 바로 진입한다.
            if (!oHashChanger.getHash()) {
                oHashChanger.replaceHash(ROOT_PATH);
            }
            AppComponent.prototype.init.apply(this, arguments);
        }
    });
});
