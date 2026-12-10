// RAP Action(createItem)을 대신하는 Mock 구현. 실제 백엔드 연결 시 필요 없다.
module.exports = {
    executeAction: async function (actionDefinition, actionData, keys, odataRequest) {
        if (actionDefinition.name !== "createItem") {
            return undefined;
        }
        // Display 모드(Active)에서는 Active Item을 바로 생성하고, Edit 모드(Draft)에서는 Draft Item을 생성한다.
        // Draft Item은 Cancel 시 폐기되고 Save 시 확정된다. (Display 모드의 저장 시점은 미확정, Mock 세션 기준)
        const isDraft = String(keys.IsActiveEntity).replace(/'/g, "") === "false";

        const items = await this.base.getEntityInterface("Items");
        const all = await items.getAllEntries(odataRequest);
        const next = all.reduce((max, item) => Math.max(max, Number(item.ID.replace(/\D/g, ""))), 0) + 1;
        const id = "I" + String(next).padStart(4, "0");

        await items.addEntry(
            {
                ID: id,
                RootID: String(keys.ID).replace(/'/g, ""),
                Name: "New item " + next,
                CreatedAt: new Date().toISOString(),
                IsActiveEntity: !isDraft,
                HasActiveEntity: false,
                HasDraftEntity: false
            },
            odataRequest
        );
        return undefined;
    }
};
