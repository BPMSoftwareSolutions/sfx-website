// Step 2 readback: can the statement provider's principal execute the installed step procedure?
import { observe, failureOf } from '../pin-inputs-and-reuse/estate.mjs';
const who = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "SELECT (SELECT USER_NAME() AS userName, SUSER_SNAME() AS loginName, IS_MEMBER(N'db_owner') AS dbOwner, IS_MEMBER(N'sidefx_reader') AS reader, HAS_PERMS_BY_NAME(N'analysis.compose_promotion_step', N'OBJECT', N'EXECUTE') AS canExecutePromotion, HAS_PERMS_BY_NAME(N'analysis.finance_executive_report_step', N'OBJECT', N'EXECUTE') AS canExecuteFinance FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;" });
console.log('who', who.runId, JSON.stringify(who.output?.value));
const ex = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "EXEC analysis.compose_promotion_step @input=N'{}',@estate_model_pk=NULL,@step=N'prepare';" });
console.log('exec', ex.runId, ex.exitCode, (await failureOf(ex.runId)).join(' ').slice(0, 400));
