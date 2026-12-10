sap.ui.define(
    [
        "sap/ui/core/mvc/ControllerExtension",
        "sap/ui/model/json/JSONModel",
        "zaifevertical0010/ext/handler/ConfirmSelection",
        "zaifevertical0010/ext/handler/PlanInfo"
    ],
    function (ControllerExtension, JSONModel, ConfirmSelection, PlanInfo) {
        "use strict";

        const SECTION = "fe::CustomSubSection::WorkContent--";
        const CREATE_ACTION = "VerticalService.createItem";

        return ControllerExtension.extend("zaifevertical0010.ext.controller.ObjectPageExt", {
            // 새로고침하면 Controller가 새로 생성되므로 실행 여부는 초기화된다. (서버 데이터는 유지)
            _bExecuted: false,

            override: {
                onInit: function () {
                    // 계획정보 Header Action의 활성 상태만 보관하는 UI 상태 모델. 업무 데이터는 담지 않는다.
                    this.base.getView().setModel(new JSONModel({ enabled: false }), "planInfo");
                },
                routing: {
                    // Root Context가 바뀌면(진입, Edit, Save, Cancel) 이전 선택의 Detail을 비운다.
                    onAfterBinding: function () {
                        this._setDetailContext(null);
                        this._applyItemsContext();
                        this._updatePlanInfo();
                    }
                },
                editFlow: {
                    // Draft Context가 사라지기 전에 선택을 해제한다.
                    // 선택이 남아 있으면 sap.fe가 이미 사라진 Context를 읽다가 TypeError를 낸다.
                    onBeforeEdit: function () {
                        this._clearSelections();
                    },
                    onBeforeSave: function () {
                        this._clearSelections();
                    },
                    onBeforeDiscard: function () {
                        this._clearSelections();
                    }
                }
            },

            // Execute: Items 생성 후 Table 01을 조회한다. Display/Edit 모드와 선택 여부에 관계없이 실행할 수 있다.
            onCreateItem: function () {
                const oContext = this.base.getView().getBindingContext();
                return this.base.editFlow
                    .invokeAction(CREATE_ACTION, { contexts: oContext, skipParameterDialog: true })
                    .then(() => {
                        this._bExecuted = true;
                        this._applyItemsContext();
                        this._updatePlanInfo();
                    })
                    .catch(function () {
                        // 오류 메시지는 Fiori Elements가 표시한다.
                    });
            },

            onItemSelectionChange: function () {
                this._updatePlanInfo();
            },

            onMasterSelectionChange: function (oEvent) {
                const aContexts = oEvent.getSource().getSelectedContexts();
                this._setDetailContext(aContexts[0] || null);
                this._updatePlanInfo();
            },

            onTabSelect: function (oEvent) {
                this._updatePlanInfo(oEvent.getParameter("selectedKey"));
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

            // 계획정보 Header Action: 활성 탭의 대상 Table에서 정확히 한 행이 선택된 경우에만 활성화한다.
            _updatePlanInfo: function (sTabKey) {
                const oModel = this.base.getView().getModel("planInfo");
                if (oModel) {
                    oModel.setProperty("/enabled", !!PlanInfo.getTarget(this.base.getExtensionAPI(), sTabKey));
                }
            },

            // Execute 전에는 Binding Context를 지정하지 않아 Items 조회 요청 자체가 발생하지 않는다.
            _applyItemsContext: function () {
                const oBox = this._byId("itemsBox");
                if (oBox) {
                    oBox.setBindingContext(this._bExecuted ? this.base.getView().getBindingContext() : null);
                }
            },

            _byId: function (sId) {
                return this.base.getExtensionAPI().byId(SECTION + sId);
            },

            _clearSelections: function () {
                ["detailsTable", "mastersTable", "itemsTable"].forEach((sId) => {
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
