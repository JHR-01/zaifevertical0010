sap.ui.define([], function () {
    "use strict";

    const ACTION = "VerticalService.confirmSelection";

    /**
     * 선택확정 처리. UI 이벤트와 분리되어 있으며 향후 RAP Action 호출로 그대로 대체된다.
     * @param {object} editFlow 컨트롤러 확장의 editFlow
     * @param {sap.ui.model.odata.v4.Context} oMaster 선택한 Master Context
     * @param {sap.ui.model.odata.v4.Context[]} aDetails 선택한 Detail Context 목록
     * @returns {Promise} Action 실행 결과
     */
    function confirm(editFlow, oMaster, aDetails) {
        if (!oMaster) {
            return Promise.reject(new Error("No master selected"));
        }
        if (!aDetails || !aDetails.length) {
            return Promise.reject(new Error("No detail selected"));
        }
        // 모든 Detail이 현재 Master에 속하는지 확인한다.
        const sDetailPrefix = oMaster.getPath() + "/_Details(";
        if (aDetails.some((oDetail) => !oDetail.getPath().startsWith(sDetailPrefix))) {
            return Promise.reject(new Error("Selected details do not belong to the selected master"));
        }
        const sDetailIds = aDetails.map((oDetail) => oDetail.getProperty("ID")).join(",");
        return editFlow.invokeAction(ACTION, {
            contexts: oMaster,
            parameterValues: [{ name: "DetailIDs", value: sDetailIds }],
            skipParameterDialog: true
        });
    }

    return { confirm };
});
