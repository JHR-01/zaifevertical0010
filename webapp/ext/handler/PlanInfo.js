sap.ui.define(["sap/ui/Device"], function (Device) {
    "use strict";

    let pDialog;
    let oDialog;

    // Dialog Fragment의 닫기 버튼 핸들러
    const oDialogHandler = {
        onClosePopup: function () {
            oDialog.close();
        }
    };

    return {
        /**
         * Object Page Header의 '계획정보' Custom Action.
         * 최초 클릭 시에만 Fragment를 생성한다. loadFragment가 Building Block 전처리를 수행한다.
         * this: Fiori Elements ExtensionAPI
         */
        onOpenPlanInfo: function () {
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
                oDialog.setStretch(Device.system.phone);
                oDialog.open();
            });
        }
    };
});
