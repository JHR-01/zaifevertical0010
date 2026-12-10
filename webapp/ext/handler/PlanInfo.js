sap.ui.define(["sap/ui/Device"], function (Device) {
    "use strict";

    const SECTION = "fe::CustomSubSection::WorkContent--";
    const TAB_TABLE = { tab01: "itemsTable", tab02: "mastersTable" };

    let pDialog;
    let oDialog;

    // Dialog Fragment의 닫기 버튼 핸들러
    const oDialogHandler = {
        onClosePopup: function () {
            oDialog.close();
        }
    };

    /**
     * 활성 탭의 대상 Table(Section 01: Table 01, Section 02: Master)에서 정확히 한 행이 선택된 경우 그 Context를 반환한다.
     * 비활성 탭과 Detail Table의 선택은 참조하지 않는다.
     * @param {sap.fe.core.ExtensionAPI} oApi ExtensionAPI
     * @param {string} [sTabKey] 활성 탭 키. 생략하면 IconTabBar에서 읽는다.
     * @returns {sap.ui.model.odata.v4.Context|null} 선택 행 Context
     */
    function getTarget(oApi, sTabKey) {
        const sKey = sTabKey || (oApi.byId(SECTION + "workTabs") || { getSelectedKey: () => "" }).getSelectedKey() || "tab01";
        const oTable = oApi.byId(SECTION + TAB_TABLE[sKey]);
        if (!oTable || !oTable.getSelectedContexts) {
            return null;
        }
        const aContexts = oTable.getSelectedContexts();
        return aContexts.length === 1 ? aContexts[0] : null;
    }

    return {
        getTarget,

        /**
         * Object Page Header의 '계획정보' Custom Action.
         * 최초 클릭 시에만 Fragment를 생성하고(loadFragment가 Building Block 전처리를 수행),
         * 열 때마다 현재 선택 행의 Context를 Dialog에 지정해 해당 행의 관련 데이터만 조회한다.
         * this: Fiori Elements ExtensionAPI
         */
        onOpenPlanInfo: function () {
            const oTarget = getTarget(this);
            if (!oTarget) {
                return Promise.resolve();
            }
            if (!pDialog) {
                pDialog = this.loadFragment({
                    id: "dataPopup",
                    name: "zaifevertical0010.ext.fragment.DataPopup",
                    controller: oDialogHandler
                }).catch(function (oError) {
                    pDialog = null;
                    throw oError;
                });
            }
            return pDialog.then(function (oLoaded) {
                oDialog = oLoaded;
                oDialog.setBindingContext(oTarget);
                oDialog.setStretch(Device.system.phone);
                oDialog.open();
            });
        }
    };
});
