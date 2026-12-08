sap.ui.define(["sap/ui/core/mvc/ControllerExtension", "sap/ui/Device"], function (ControllerExtension, Device) {
    "use strict";

    const DETAIL_BOX_ID = "fe::CustomSubSection::Section02--detailBox";
    const CREATE_ACTION = "VerticalService.createItem";

    return ControllerExtension.extend("zaifevertical0010.ext.controller.ObjectPageExt", {
        override: {
            routing: {
                // Root Context가 바뀌면(진입, Edit, Save, Cancel) 이전 선택의 Detail을 비운다.
                onAfterBinding: function () {
                    this._setDetailContext(null);
                }
            }
        },

        onCreateItem: function () {
            const oContext = this.base.getView().getBindingContext();
            return this.base.editFlow
                .invokeAction(CREATE_ACTION, { contexts: oContext, skipParameterDialog: true })
                .catch(function () {
                    // 오류 메시지는 Fiori Elements가 표시한다.
                });
        },

        onMasterSelectionChange: function (oEvent) {
            const aContexts = oEvent.getSource().getSelectedContexts();
            this._setDetailContext(aContexts[0] || null);
        },

        onOpenPopup: function () {
            // 최초 클릭 시에만 생성한다. loadFragment가 Building Block 전처리를 수행한다.
            if (!this._pPopup) {
                this._pPopup = this.base
                    .getExtensionAPI()
                    .loadFragment({
                        id: "dataPopup",
                        name: "zaifevertical0010.ext.fragment.DataPopup",
                        controller: this
                    })
                    .catch((oError) => {
                        this._pPopup = null;
                        throw oError;
                    });
            }
            return this._pPopup.then((oDialog) => {
                this._oPopup = oDialog;
                oDialog.setStretch(Device.system.phone);
                oDialog.open();
            });
        },

        onClosePopup: function () {
            this._oPopup.close();
        },

        // null을 지정하면 상위 Context를 상속하지 않아 Detail Table이 빈다.
        _setDetailContext: function (oContext) {
            const oDetailBox = this.base.getExtensionAPI().byId(DETAIL_BOX_ID);
            if (oDetailBox) {
                oDetailBox.setBindingContext(oContext);
            }
        }
    });
});
