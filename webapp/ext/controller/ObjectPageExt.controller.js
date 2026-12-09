sap.ui.define(
    ["sap/ui/core/mvc/ControllerExtension", "zaifevertical0010/ext/handler/ConfirmSelection"],
    function (ControllerExtension, ConfirmSelection) {
        "use strict";

        const SECTION = "fe::CustomSubSection::WorkContent--";
        const CREATE_ACTION = "VerticalService.createItem";

        return ControllerExtension.extend("zaifevertical0010.ext.controller.ObjectPageExt", {
            override: {
                routing: {
                    // Root Context가 바뀌면(진입, Edit, Save, Cancel) 이전 선택의 Detail을 비운다.
                    onAfterBinding: function () {
                        this._setDetailContext(null);
                    }
                },
                editFlow: {
                    // Draft Context가 사라지기 전에 선택을 해제한다.
                    // 선택이 남아 있으면 sap.fe가 이미 사라진 Context를 읽다가 TypeError를 낸다.
                    onBeforeSave: function () {
                        this._clearSelections();
                    },
                    onBeforeDiscard: function () {
                        this._clearSelections();
                    }
                }
            },

            // Execute: Items 생성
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

            // 선택확정: UI 이벤트에서 Context만 취득하고 처리는 ConfirmSelection 모듈에 위임한다.
            onConfirmSelection: function () {
                const oMasters = this._byId("mastersTable");
                const oDetails = this._byId("detailsTable");
                return ConfirmSelection.confirm(
                    this.base.editFlow,
                    oMasters.getSelectedContexts()[0],
                    oDetails.getSelectedContexts()
                ).catch(function () {
                    // 오류 메시지는 Fiori Elements가 표시한다.
                });
            },

            _byId: function (sId) {
                return this.base.getExtensionAPI().byId(SECTION + sId);
            },

            _clearSelections: function () {
                ["detailsTable", "mastersTable"].forEach((sId) => {
                    const oTable = this._byId(sId);
                    if (oTable && oTable.getSelectedContexts) {
                        oTable.getSelectedContexts().forEach(function (oSelected) {
                            oSelected.setSelected(false);
                        });
                    }
                });
            },

            // null을 지정하면 상위 Context를 상속하지 않아 Detail Table이 빈다.
            // Context는 재사용될 수 있으므로 이전 Detail의 선택 상태를 먼저 해제한다.
            _setDetailContext: function (oContext) {
                const oDetails = this._byId("detailsTable");
                if (oDetails && oDetails.getSelectedContexts) {
                    oDetails.getSelectedContexts().forEach(function (oSelected) {
                        oSelected.setSelected(false);
                    });
                }
                const oDetailBox = this._byId("detailBox");
                if (oDetailBox) {
                    oDetailBox.setBindingContext(oContext);
                }
            }
        });
    }
);
